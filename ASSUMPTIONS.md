# Assumptions

## 1. Visitor Identification

A returning visitor is identified using a generated UUID stored in
browser localStorage.

The visitor name is not treated as a unique identifier.

## 2. Identity Scope

The visitor UUID is associated with the browser storage used for the
visit. Clearing storage or using another browser/device can result in
a new visitor identity.

## 3. Consent

Visitors must explicitly consent to public slideshow display before
photos are accepted.

## 4. Supported Formats

JPG, JPEG, PNG, and WebP are supported.

## 5. File Size

Each photo is limited to 5 MB.

## 6. Photo Count

A maximum of 5 photos is accepted per upload request.

## 7. Slideshow Duration

Each photo is displayed for approximately 5 seconds.

## 8. Slideshow Refresh

The display polls for updated photos approximately every 10 seconds.
Polling is sufficient for this assignment and avoids unnecessary
WebSocket complexity.

## 9. Storage

Image files are stored in `server/uploads` during development.
PostgreSQL stores file metadata and visitor relationships.

## 10. Concurrent Uploads

Multiple visitors may upload at approximately the same time. Unique
generated filenames and PostgreSQL transactions are used to avoid
collisions and partial database commits.

## 11. Display

The `/display` route is intended for a computer or smart-TV browser.
Browser fullscreen can be used by the operator.

## 12. Authentication

Visitor login/password authentication is outside the current scope.
The visitor UUID is not intended to be a security credential.

## 13. Deployment

Local PostgreSQL and local file storage are used for development.
Production cloud storage/deployment is outside the minimum scope.

## 14. Retention

No automatic deletion policy is implemented in the assignment scope.