# Visitor Photo Slideshow

A simple web application that allows visitors to submit photos with
consent and automatically displays those photos on a dedicated
slideshow screen. Returning visitors using the same browser can
upload additional photos while their previous photos remain associated
with the same visitor.

## Features

- Visitor name collection
- Browser-based returning visitor identification
- Multiple photo upload
- Photo preview
- Consent handling
- JPG/JPEG/PNG/WebP validation
- 5 MB per-photo limit
- Maximum 5 photos per upload
- Unique server-generated filenames
- PostgreSQL metadata storage
- Full-screen display route
- 5-second slideshow rotation
- Automatic slideshow refresh
- Empty slideshow state
- Concurrent upload support
- Transactional photo metadata insertion

## Technology Stack

- Frontend: React, Vite, React Router, Tailwind CSS
- Backend: Node.js, Express.js, Multer
- Database: PostgreSQL
- Tools: Git, GitHub, Postman

## Prerequisites

- Node.js and npm
- PostgreSQL
- Git

## Setup

### 1. Database

Create a PostgreSQL database named:

```text
visitor_slideshow
```

Run:

```text
database/schema.sql
```

against the database.

### 2. Backend

```bash
cd server
npm install
```

Copy `.env.example` to `.env` and set the PostgreSQL connection string.

Start:

```bash
npm run dev
```

Backend:

```text
http://localhost:5000
```

### 3. Frontend

```bash
cd client
npm install
```

Copy `.env.example` to `.env`.

Start:

```bash
npm run dev
```

Visitor screen:

```text
http://localhost:5173/visit
```

Display screen:

```text
http://localhost:5173/display
```

## API

```text
POST /api/visitors
POST /api/photos
GET  /api/visitors/:visitorId/photos
GET  /api/slideshow/photos
GET  /api/health
GET  /api/health/db
```

## Privacy

Visitors must explicitly consent before their photos can be stored for
public slideshow display. The slideshow query only returns records
where `consent_given = TRUE`.

## Returning Visitors

A generated visitor UUID is stored in browser localStorage. Reusing the
same browser therefore allows subsequent visits to be associated with
the existing visitor.

This is an application-level identification mechanism, not identity
verification.

## Architecture

See `ARCHITECTURE.md`.

## Assumptions

See `ASSUMPTIONS.md`.

## AI Development Log

See `AI_LOG.md`.

## Testing

See `tests/manual-test-plan.md`.

## Scope

The project intentionally avoids unnecessary infrastructure such as
microservices, Redis, WebSockets, Kubernetes, and message queues.
The goal is a simple, explainable implementation that satisfies the
assignment requirements.