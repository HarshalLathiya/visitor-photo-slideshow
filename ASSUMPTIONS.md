# Assumptions

Every gap in the brief that I had to fill, the option I chose, and why.

## Setting

1. **Visitors upload from their own phones.** The venue shows the upload address (for example as a QR code) and visitors open it in their phone's browser. This needs no app install and no shared kiosk, and it is what makes the "remember me on this device" part of visitor identification work. A shared kiosk tablet also works, but see assumption 6.
2. **The display is a web browser on a smart TV or computer**, opened full screen at `/display?key=…`. No app is installed on the TV. More than one display can be open; they all show the same slide at the same time.
3. **One venue, one server, one slideshow.** There is a single play queue. Multiple venues or rooms would need a queue per room; that is out of scope.

## Returning visitors

4. **A returning visitor is identified by a visitor code that the server issues on their first upload** (for example `DH0R-JHTF`). The phone stores it in `localStorage`, so on the same phone the visitor is recognised automatically. On another device they type the code in. Options I rejected:
   - *Name only:* two visitors called "Priya" would see each other's photos, and anyone could replay someone else's photos by typing their name.
   - *Name plus a PIN the visitor chooses:* a 4-digit PIN can be guessed in 10,000 tries, and the same code is also used to delete photos. Two people can also pick the same name and PIN.
   - *Email or phone number:* more personal data to store and protect, and it would need verification to stop impersonation.
   - *Face recognition:* biometric data is far more sensitive than the photos themselves and needs explicit consent; it is out of proportion for this app.
   - *Cookie only:* the visitor is lost if they change phone or clear their browser, with no way back.

   The code is 8 characters from a 32-character alphabet (40 bits, about a trillion combinations), so it cannot realistically be guessed. It avoids I, L, O and U, and input is forgiving (lower case, spaces, missing dash, O typed for 0). Only a SHA-256 hash of the code is stored, so a copy of the database does not reveal anyone's code.
5. **A wrong code is an error, not a new visitor.** If someone types a code that does not exist, the upload is refused with a clear message, instead of silently creating a new visitor whose earlier photos would then be missing.
6. **Shared devices:** if a phone or kiosk already has a code saved, the page says "Welcome back, Asha … Not you?" so the next person can start fresh. On a shared kiosk, staff should press "Not you?" between visitors.
7. **Name changes:** the code identifies the visitor, not the name. If a returning visitor types a different name, the stored name is updated.

## Slideshow behaviour

8. **"Specific duration" means a fixed time per photo**, set by `SLIDE_SECONDS` (default 8 seconds). It is the same for every photo.
9. **New photos play first, then the visitor's earlier photos, newest first**, up to `MAX_PREVIOUS_PHOTOS` (default 10). The cap stops one returning visitor with many photos from holding the screen for minutes.
10. **When the queue is empty, the display shows an idle screen** with the upload address. It does not loop old photos. Photos are shown publicly only when their owner has just uploaded, which keeps public display tied to a fresh, deliberate action.
11. **The queue is held in memory.** If the server restarts, anything waiting to play is dropped. The photos themselves are kept and play again on the visitor's next upload.
12. **"Plays as soon as the upload completes"** means the photo is queued the moment the server has validated and saved it. If the screen is free it appears immediately; otherwise the visitor is told roughly how many seconds until it starts.

## Several uploads at once

13. **All simultaneous uploads are accepted** and played first come, first served, in the order the uploads finish. Each visitor's batch plays as one block; photos from different visitors are never mixed.
14. **Uploads are streamed to disk**, not held in memory, so several large uploads at once do not exhaust the server's RAM.
15. **No limit on queue length or upload rate.** At an event of this kind, a long queue is a better outcome than turning visitors away. Rate limiting would also be hard to do fairly, because a venue's Wi-Fi often puts everyone behind one IP address.

## Files

16. **Accepted types are JPEG, PNG and WebP**, which every phone browser can produce. iPhones normally convert HEIC photos to JPEG when a web page's file picker asks only for JPEG, PNG or WebP, so HEIC is not accepted directly. GIFs and animated images are rejected, because the display shows still photos.
17. **The file's content is checked, not its name or the type the browser claims.** Each file is decoded with sharp. Anything that does not decode as a still JPEG, PNG or WebP is rejected.
18. **Limits: 10 MB per photo and 10 photos per upload** (configurable). 10 MB covers full-resolution phone photos. Images larger than 50 megapixels are rejected to stop "decompression bomb" files.
19. **An upload is all or nothing.** If one file is invalid, none are saved and the error names the bad file. Partly accepting an upload would leave the visitor unsure what will appear on screen.
20. **Photos are stored re-encoded as JPEG, at most 1920×1080**, which is what a 1080p TV needs. Originals are not kept.

## Privacy and consent

21. **Consent is a required checkbox on every upload**, worded to cover: display on the public screen, replay on later visits, that everyone in the photo agreed, and that the photos can be deleted with the visitor code. The time of consent is stored with each photo.
22. **Only the first name is shown on screen.** The full name is stored only so the upload page can greet the visitor.
23. **EXIF metadata, including GPS location, is removed** from every photo, because re-encoding discards it.
24. **The display page needs a secret key (`DISPLAY_KEY`)** to receive slides and load photos. Anyone at the venue can upload, but only the venue's screens can fetch photos. Photo IDs are random UUIDs, so they cannot be guessed either.
25. **Visitors can delete their data at any time** with their visitor code ("Remove my photos"). This deletes their name, every photo file and database row, and anything queued, and takes their photo off the screen immediately.
26. **No automatic retention period.** Photos are kept until the visitor deletes them or the operator clears the `data/` folder, because replaying photos on a later visit requires keeping them. An operator who wants a retention limit should clear the data after the event.
27. **No content moderation.** The brief says photos play as soon as an upload completes, so there is no approval step. The consent wording, first-name-only captions and the display key reduce risk, but an operator who expects misuse would need to add a moderation step. This is the main trade-off of the brief's "as soon as" requirement.
28. **No age check.** The app assumes visitors are adults or are supervised by an adult who consents for them.
29. **HTTPS is handled by the host** (see the Deploying section of the README), not by the app itself.
