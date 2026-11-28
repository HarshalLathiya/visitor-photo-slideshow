# AI Development Log

## Purpose

This document records representative AI-assisted development decisions
and the engineering review used during implementation.

> Before submission, replace or expand this log with the exact prompts,
> responses, and screenshots/history that you personally retained during
> development. Do not claim an interaction occurred if it was not part
> of your actual development record.

## Interaction 1 — Requirement Analysis

Goal: Convert the assignment into functional requirements covering
visitor identification, public photo consent, upload validation,
concurrent uploads, returning visitors, and slideshow behavior.

Decision: Use the assignment requirements as the baseline and document
all implementation assumptions.

## Interaction 2 — Technology Selection

Goal: Choose a realistic stack without overengineering.

Decision:
- React
- Node.js
- Express.js
- PostgreSQL
- Multer
- Tailwind CSS

WebSockets, Redis, microservices, and Kubernetes were intentionally
excluded from the minimum design.

## Interaction 3 — Database Design

Goal: Model visitors and photos.

Decision: Use two primary entities with a one-to-many relationship:

```text
Visitor 1 ---- * Photos
```

A UUID identifies each visitor.

## Interaction 4 — Returning Visitor Design

Goal: Support returning visitors without login.

Decision: Generate a UUID and persist it in browser localStorage. The
visitor name is not used as the unique identifier.

## Interaction 5 — AI Review: Object URL Lifecycle

The photo preview implementation needed lifecycle management for
`URL.createObjectURL`.

Review identified that object URLs should be revoked when the preview
component is unmounted or the file changes.

Correction: Use `useEffect` with cleanup:

```js
return () => URL.revokeObjectURL(objectUrl);
```

Lesson: AI-generated React code must be reviewed for lifecycle and
resource-management behavior.

## Interaction 6 — Backend Validation

Goal: Prevent unsupported files, oversized uploads, excessive file
counts, invalid visitor IDs, and missing consent.

Decision: Validate at both frontend and backend. Frontend validation
provides user feedback; backend validation protects the API boundary.

## Interaction 7 — AI Review: Partial Upload Consistency

A sequential implementation could save files and then insert metadata
one record at a time. If a later insert failed, earlier database
records/files could become inconsistent.

Correction:
- PostgreSQL transaction for metadata
- rollback on database error
- cleanup of uploaded files after failed persistence

Lesson: File + database workflows require failure-path design, not only
happy-path implementation.

## Interaction 8 — Slideshow Update Strategy

Goal: Make newly uploaded photos appear without manually refreshing the
display.

Decision: Periodic REST polling was selected instead of WebSockets
because the assignment does not require real-time infrastructure.

## Interaction 9 — Testing Strategy

Goal: Verify the complete application and explicitly test failure cases.

Decision: Use a documented manual test plan, including:
- valid uploads
- invalid files
- consent
- returning visitors
- slideshow
- concurrent uploads
- invalid IDs
- missing visitors
- broken image files

## Engineering Review

AI was used as an assistant. Generated code was reviewed against the
requirements, framework behavior, failure scenarios, privacy constraints,
and project scope. The final repository should contain the actual
development history and evidence used by the student.