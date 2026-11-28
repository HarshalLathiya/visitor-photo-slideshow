# Architecture

## Overview

The application uses a simple client-server architecture.

```text
Visitor Browser
      |
      | HTTP
      v
React Frontend
  | /visit
  | /display
      |
      | REST API
      v
Node.js + Express
  | validation
  | controllers
  | services
  | upload handling
      |
      +----------> PostgreSQL
      |
      +----------> server/uploads
```

## Stack

### Frontend

- React
- Vite
- React Router
- Tailwind CSS

### Backend

- Node.js
- Express.js
- Multer

### Database

- PostgreSQL

## Database

### visitors

- `id` UUID primary key
- `name`
- `created_at`
- `updated_at`

### photos

- `id` UUID primary key
- `visitor_id` foreign key
- `original_filename`
- `stored_filename`
- `mime_type`
- `file_size`
- `storage_path`
- `consent_given`
- `created_at`

Relationship:

```text
Visitor 1 -------- * Photos
```

## Upload Flow

```text
Name
  |
  v
Create/reuse visitor UUID
  |
  v
Select photos
  |
  v
Consent
  |
  v
Frontend validation
  |
  v
POST /api/photos
  |
  v
Backend validation
  |
  v
Multer storage
  |
  v
PostgreSQL transaction
  |
  v
Success
```

## Slideshow Flow

```text
/display
   |
   v
GET /api/slideshow/photos
   |
   v
Only consented photos
   |
   v
Display current photo
   |
   v
Wait ~5 seconds
   |
   v
Next photo
   |
   v
Poll API ~10 seconds
```

## Security/Privacy

Frontend validation improves usability, but backend validation is the
security boundary. Consent is checked before metadata is stored, and
the slideshow query filters to consented records.

## Concurrency

Each file receives a UUID/timestamp-based stored filename, so two
visitors can upload files with the same original filename without
overwriting one another. Metadata insertion uses a PostgreSQL
transaction.

## Intentional Simplicity

The project does not introduce microservices, Redis, WebSockets,
Kubernetes, or message queues because those technologies are not
needed for the current assignment scope.