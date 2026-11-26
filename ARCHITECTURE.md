# Architecture

## Overview

One Node.js process serves both web pages, accepts uploads, stores photos on disk and metadata in SQLite, and runs the single slideshow queue. Displays hold an open Server-Sent Events (SSE) connection, and the server pushes each slide to them when it starts.

```mermaid
flowchart LR
    subgraph Visitors
        P1[Phone browser<br/>upload page]
        P2[Phone browser<br/>upload page]
    end
    subgraph Server["Node.js server (Express)"]
        U[POST /api/uploads<br/>multer: stream to tmp/]
        V[images.js<br/>sharp: decode, check,<br/>resize, strip EXIF]
        DB[(SQLite<br/>visitors, photos)]
        FS[(data/photos/<br/>uuid.jpg)]
        Q[SlideshowQueue<br/>in memory, FIFO]
        E[GET /api/display/events<br/>SSE, needs key]
        F[GET /api/photos/:id<br/>needs key]
        D[POST /api/forget]
    end
    TV[TV / computer browser<br/>display page]

    P1 & P2 -->|name, consent, photos,<br/>visitor code| U --> V
    V --> FS
    V --> DB
    U -->|enqueue new + earlier photos| Q
    Q -->|slide event| E -->|push| TV
    TV -->|img src| F --> FS
    P1 -->|visitor code| D --> DB & FS & Q
```

## Stack choices

| Choice | Why | Alternatives considered |
| --- | --- | --- |
| **Node.js + Express 4** | Uploads are I/O-bound and the display needs long-lived connections; Node handles many of both in one process. Express is small and well known. | Python/FastAPI would work equally well. A full framework such as Next.js adds a build step and features this app does not use. |
| **SQLite via `node:sqlite`** | Two small tables, one server. No database server to install or run, and it is built into Node, so there is no native module to compile. Writes are synchronous, so transactions cannot interleave. | PostgreSQL is needed only for several app servers. A JSON file would need hand-written locking for concurrent uploads. |
| **Photos on local disk** | Simple, fast, and easy to delete for privacy. The database holds only metadata. | Object storage (S3) is the next step if the app needed several servers. |
| **multer (disk storage)** | Streams each file to a temporary file and enforces size and count limits while receiving, so a large upload is stopped early and several uploads at once do not fill RAM. | Memory storage would hold up to 100 MB per request in RAM. |
| **sharp** | Decodes the image to prove it really is one, rejects decompression bombs, applies EXIF rotation, resizes for a 1080p screen and discards metadata (GPS) in one step. | Checking "magic bytes" only proves the first few bytes look right, not that the file is a usable image, and does not remove metadata. |
| **Server-Sent Events** | One-way server-to-display push is all that is needed. Built into browsers (`EventSource`) with automatic reconnection, and needs no library. | WebSockets are two-way and need a library; polling adds delay and wasted requests. |
| **Plain HTML/CSS/JS** | Two simple pages. No build step, works on any TV browser. | React or similar would be more code than the pages themselves. |

## Data model

```mermaid
erDiagram
    VISITORS ||--o{ PHOTOS : uploads
    VISITORS {
        integer id PK
        text code_hash UK "SHA-256 of the visitor code"
        text name "as typed; only the first word is displayed"
        text created_at
    }
    PHOTOS {
        text id PK "random UUID, also the file name"
        integer visitor_id FK "ON DELETE CASCADE"
        integer width
        integer height
        text consented_at "when the consent box was ticked"
        text created_at
    }
```

- The visitor code itself is never stored, only its hash. It is shown once to the visitor and kept on their phone.
- Photo files live at `data/photos/<id>.jpg`. Deleting a visitor deletes their rows (cascade) and then their files.
- Index `photos(visitor_id, created_at)` makes "this visitor's photos, newest first" fast.

In memory, the queue holds slides: `{ photoId, visitorId, caption, isNew }`. Displays receive only `{ photoUrl, caption, isNew, durationMs }`; internal IDs are not sent.

## Upload flow

```mermaid
sequenceDiagram
    participant Phone
    participant Server
    participant Disk as tmp/ and photos/
    participant DB as SQLite
    participant Queue
    participant TV

    Phone->>Server: POST /api/uploads (name, consent, code?, photos)
    Server->>Disk: stream files to tmp/ (stop at 10 MB or 10 files: 413 / 400)
    Server->>Server: check name, consent, at least one photo (400)
    opt visitor code sent
        Server->>DB: find visitor by SHA-256(code) (404 if unknown)
    end
    Server->>Disk: decode + re-encode each file to photos/uuid.jpg (in parallel)
    alt any file invalid
        Server->>Disk: delete the files already converted
        Server-->>Phone: 422 "photo.jpg is not a readable image."
    else all valid
        Server->>DB: one transaction: create visitor (new) + insert photo rows
        Server->>Queue: enqueue new photos, then up to 10 earlier photos
        Queue-->>TV: 'slide' event (if the screen was free)
        Server-->>Phone: 201 { visitorCode, returning, startsInSeconds, ... }
    end
    Server->>Disk: delete tmp/ files (before responding)
```

## Concurrency

- **Receiving:** each request streams to its own temporary file; there is no shared buffer.
- **Saving:** photo file names are random UUIDs, so two uploads cannot overwrite each other. Database writes run in `BEGIN IMMEDIATE` transactions; because `node:sqlite` is synchronous and Node runs JavaScript on one thread, two transactions never interleave.
- **Playing:** `SlideshowQueue` is one array of slides with one timer. A visitor's slides are appended together in a single synchronous call, so another upload cannot slip in between them. Order is the order in which uploads finish processing.
- **Wait time:** returned to the visitor as the time left on the current slide plus `SLIDE_SECONDS` for each slide queued before theirs.
- **Displays:** every display subscribes to the same queue, so all screens show the same slide. A display that connects late receives the current slide straight away.

Tested by `simultaneous uploads are all saved and queued without interleaving` (8 parallel uploads) in `test/api.test.js`.

## Privacy and security controls

| Risk | Control |
| --- | --- |
| Photos shown without permission | Consent checkbox required on every upload, checked on the server; consent time stored per photo |
| Location leaked through photo metadata | All EXIF removed by re-encoding |
| Full names on a public screen | Only the first word of the name is displayed |
| Anyone downloading photos from the server | Photos and the slide stream require `DISPLAY_KEY` (compared in constant time); photo IDs are random UUIDs |
| Someone replaying or deleting another person's photos | Server-issued 40-bit visitor code, stored hashed |
| Visitor changes their mind | "Remove my photos" deletes rows, files and queued slides, and removes the photo from screen immediately |
| Malicious or broken files | Decoded by sharp; type, animation and 50-megapixel limits; stored only as freshly encoded JPEG |
| Oversized uploads | 10 MB per file and 10 files per request, enforced while streaming |
| Script injection through names | Names are shown with `textContent`, never as HTML |
| Path traversal through photo URLs | Photo IDs must match the UUID format and exist in the database |
