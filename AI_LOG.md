# AI Log

Tool used: Claude (Claude Opus 5.5) as a coding agent with a shell, which wrote the code, ran the tests and checked the pages in a headless browser.

Below are the key interactions. Entries 3 to 7 are five cases where the AI was wrong, with how each was noticed and how it was fixed. Each was caught by running or re-reading the code, not by trusting the AI's output.

---

### 1. Initial brief: build exactly what the assignment asks

**Prompt:** The assignment PDF, plus: "no overengineering, just do as this requirement says. No extra stuff, quality stuff only. Give me repo zip at the end after testing."

**What the AI did:** Proposed one Node.js process with Express, SQLite (built into Node), sharp for images, Server-Sent Events for the display and two plain HTML pages. It left out things the brief did not ask for: no React or build step, no user accounts, no Docker, no admin panel.

**Decision kept:** The small stack. Every dependency has one clear job (see ARCHITECTURE.md).

### 2. How to recognise a returning visitor

**Interaction:** The AI's first plan was "name plus a 4-digit PIN chosen by the visitor".

**Problem:** On reflection the AI rejected its own plan. A 4-digit PIN can be guessed in 10,000 tries, and the same secret would protect "delete my photos", so a guesser could delete someone else's photos. Two people could also pick the same name and PIN and see each other's photos. Rate limiting would not help, because venue Wi-Fi often puts everyone behind one IP address.

**Fix:** The server issues a random 8-character code (40 bits) that the phone remembers and the visitor can retype on another device. Only its SHA-256 hash is stored. Reasons and other rejected options are in ASSUMPTIONS.md (item 4).

### 3. AI was wrong: async route handler that Express 4 cannot catch

**What happened:** The AI wrote `/api/forget` as an `async` handler that `throw`s a 404 error. Express 4 does not catch rejected promises, so an unknown code would have caused an unhandled promise rejection, which by default stops the whole Node process (taking the slideshow down), instead of returning 404.

**How it was noticed:** Re-reading the generated route before running anything.

**Fix:** Wrapped the body so errors go to `next()`. The test `deleting with an unknown or malformed code returns a clean error` now covers it.

### 4. AI was wrong (twice): temporary upload files outliving the request

**What happened:** The upload route deleted multer's temporary files in a `.finally()` that ran *after* the response had been sent. The test `a new visitor gets a code…` failed, because the `tmp/` folder still contained a file when the test checked it.

**First fix, also wrong:** The AI moved clean-up into a `try/finally`, but `res.json()` was inside the `try`, so the response was still sent before clean-up. Noticed on re-reading the change, before running it.

**Final fix:** Run the upload, store the result or the error, `await` the clean-up, *then* respond. Every upload test now checks that `tmp/` is empty, including rejected and over-size uploads.

### 5. AI was wrong: the tests themselves had a bug

**What happened:** The tests "uploads without consent are refused" and "a name is required" failed with `201 Created`. At first sight that looked like a serious bug: photos being accepted without consent.

**How it was noticed:** Checking the request the test actually sent. The test helper used default parameters (`consent = 'yes'`), and in JavaScript passing `undefined` triggers the default, so "no consent" was sent as `consent=yes`. The app was correct; the test was wrong.

**Fix:** The helper now merges options explicitly, so `consent: undefined` really leaves the field out. In the same round, the queue tests failed because Node's mock timers do not run a timer scheduled during the same `tick()`. Fixed by advancing one slide at a time.

**Lesson:** When an AI-written test fails, check the test as well as the code.

### 6. AI was wrong (twice): an "animated" test image that was not animated

**What happened:** The test "files are checked by content" expected an animated WebP to be rejected, but the upload succeeded.

**How it was noticed:** Instead of loosening the app check, the AI inspected the fixture with `sharp(...).metadata()`: it had no `pages`, so it was not animated. The AI's first attempt (sharp's `join: { animated: true }`) did not produce an animation. Its second attempt (a hand-built 2-frame GIF converted to WebP) was also not animated, because the two frames were identical and the WebP encoder merged them.

**Fix:** Made the two frames different colours, then confirmed `pages === 2` before using the fixture. The app's check was correct throughout.

### 7. AI was wrong: a confident but false explanation of a failing test

**What happened:** The display event-stream test hung for 25 seconds and then failed. The AI stated that the cause was that `req.on('close')` fires as soon as a GET request's body has been read, which would unsubscribe every display immediately, and changed the code to `res.on('close')`.

**How it was noticed:** The test still failed after the "fix". The AI then put `req.on('close')` back and ran a small script against a real server: the display stayed subscribed and received the slide. The explanation was wrong.

**Real cause:** A bug in the test's stream reader. It used `res.once('data')`; between calls no listener was attached, and a stream in flowing mode drops chunks that arrive with no listener.

**Fix:** The test now uses one persistent `data` listener. `res.on('close')` was kept, because it is tied to the response stream, but the misleading code comment was corrected.

**Lesson:** Verify an AI's explanation by reproducing it, not only by checking that the symptom goes away.

### 8. Final testing before hand-over

**Prompt:** "Give me repo zip at the end after testing."

**What the AI did:**
- Ran the 26 automated tests 5 times in a row to check for flaky results (all passed each time).
- Started a real server and drove one TV page and three phone pages in headless Chrome: consent error, fake image, two visitors queued, returning visit on the same phone and on a new device with the code typed sloppily, deletion, and a wrong display key. Results are in the README.
- Tried to render the Mermaid diagrams with mermaid-cli to check their syntax; that tool was not allowed in the environment, so the one unusual piece of syntax (quotes in an edge label) was removed instead.
