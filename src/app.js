const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');
const multer = require('multer');

const { processImage, InvalidImageError } = require('./images');
const { generateCode, normalizeCode, hashCode } = require('./visitorCode');

const MB = 1024 * 1024;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function cleanName(raw) {
  if (typeof raw !== 'string') return null;
  const name = raw.normalize('NFC').replace(/\p{Cc}/gu, '').replace(/\s+/g, ' ').trim();
  return name.length >= 1 && name.length <= 50 ? name : null;
}

/** Only the first name is ever shown on the public display. */
function firstName(name) {
  return name.split(' ')[0].slice(0, 30);
}

async function removeQuietly(file) {
  await fsp.rm(file, { force: true }).catch(() => {});
}

function createApp({ config, db, queue }) {
  const photosDir = path.join(config.dataDir, 'photos');
  const tmpDir = path.join(config.dataDir, 'tmp');
  fs.mkdirSync(photosDir, { recursive: true });
  fs.mkdirSync(tmpDir, { recursive: true });

  const photoPath = (id) => path.join(photosDir, `${id}.jpg`);
  const keyDigest = crypto.createHash('sha256').update(config.displayKey).digest();

  const app = express();
  app.disable('x-powered-by');
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/display', (req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'display.html')));

  app.get('/api/config', (req, res) => {
    res.json({ maxFileMb: config.maxFileMb, maxFilesPerUpload: config.maxFilesPerUpload });
  });

  // ---- Uploads -------------------------------------------------------------

  // Files are streamed to disk rather than held in memory, so several large
  // uploads at the same time do not exhaust the server's RAM.
  const receiveFiles = multer({
    dest: tmpDir,
    limits: {
      fileSize: config.maxFileMb * MB,
      files: config.maxFilesPerUpload,
      fields: 10,
      fieldSize: 1024,
    },
  }).array('photos', config.maxFilesPerUpload);

  app.post('/api/uploads', (req, res, next) => {
    receiveFiles(req, res, async (err) => {
      if (err) return next(err);
      let body;
      let error;
      try {
        body = await handleUpload(req);
      } catch (e) {
        error = e;
      }
      // Remove temporary files before responding, so none outlive the request.
      await Promise.all((req.files || []).map((f) => removeQuietly(f.path)));
      if (error) return next(error);
      res.status(201).json(body);
    });
  });

  async function handleUpload(req) {
    const files = req.files || [];
    const name = cleanName(req.body.name);
    if (!name) throw new HttpError(400, 'Please enter your name (1 to 50 characters).');
    if (req.body.consent !== 'yes') {
      throw new HttpError(400, 'You must agree to your photos being shown on the public display.');
    }
    if (files.length === 0) throw new HttpError(400, 'Please choose at least one photo.');

    let visitor = null;
    let code = null;
    const rawCode = typeof req.body.visitorCode === 'string' ? req.body.visitorCode.trim() : '';
    if (rawCode) {
      code = normalizeCode(rawCode);
      visitor = code && db.findVisitorByCodeHash(hashCode(code));
      if (!visitor) {
        throw new HttpError(
          404,
          'We could not find that visitor code. Check it, or clear it to continue as a new visitor.'
        );
      }
    }

    // Validate and convert every file before saving anything: an upload is all or nothing.
    const results = await Promise.allSettled(
      files.map(async (f) => {
        const id = crypto.randomUUID();
        const dims = await processImage(f.path, photoPath(id));
        return { id, ...dims };
      })
    );
    const saved = results.filter((r) => r.status === 'fulfilled').map((r) => r.value);
    const failedIndex = results.findIndex((r) => r.status === 'rejected');
    if (failedIndex !== -1) {
      await Promise.all(saved.map((p) => removeQuietly(photoPath(p.id))));
      const reason = results[failedIndex].reason;
      if (reason instanceof InvalidImageError) {
        throw new HttpError(422, `"${files[failedIndex].originalname}" ${reason.message}.`);
      }
      throw reason;
    }

    const returning = Boolean(visitor);
    const previousPhotoIds = returning
      ? db.photoIdsForVisitor(visitor.id).slice(0, config.maxPreviousPhotos)
      : [];

    try {
      db.transaction(() => {
        if (returning) {
          db.renameVisitor(visitor.id, name);
        } else {
          code = generateCode();
          visitor = db.createVisitor(hashCode(code), name);
        }
        db.addPhotos(visitor.id, saved, new Date().toISOString());
      });
    } catch (err) {
      await Promise.all(saved.map((p) => removeQuietly(photoPath(p.id))));
      throw err;
    }

    const waitMs = queue.enqueue({
      visitorId: visitor.id,
      caption: firstName(name),
      newPhotoIds: saved.map((p) => p.id),
      previousPhotoIds,
    });

    return {
      returning,
      visitorCode: code, // normalized; shown prominently to new visitors so they can keep it
      newPhotos: saved.length,
      previousPhotos: previousPhotoIds.length,
      startsInSeconds: Math.ceil(waitMs / 1000),
    };
  }

  // ---- Withdrawing consent -------------------------------------------------

  // Express 4 does not catch rejected promises, so async handlers must pass errors to next().
  app.post('/api/forget', express.json({ limit: '1kb' }), (req, res, next) => {
    (async () => {
      const code = normalizeCode(req.body && req.body.visitorCode);
      const visitor = code && db.findVisitorByCodeHash(hashCode(code));
      if (!visitor) throw new HttpError(404, 'We could not find that visitor code.');

      const photoIds = db.deleteVisitor(visitor.id);
      queue.removeVisitor(visitor.id);
      await Promise.all(photoIds.map((id) => removeQuietly(photoPath(id))));
      res.json({ deletedPhotos: photoIds.length });
    })().catch(next);
  });

  // ---- Display (requires the display key) ----------------------------------

  function requireDisplayKey(req, res, next) {
    const given = typeof req.query.key === 'string' ? req.query.key : '';
    const givenDigest = crypto.createHash('sha256').update(given).digest();
    if (!crypto.timingSafeEqual(givenDigest, keyDigest)) {
      return res.status(401).json({ error: 'Invalid display key.' });
    }
    next();
  }

  function toPublicSlide(slide) {
    if (!slide) return null;
    return {
      photoUrl: `/api/photos/${slide.photoId}`,
      caption: slide.caption,
      isNew: slide.isNew,
      durationMs: slide.durationMs,
    };
  }

  app.get('/api/display/events', requireDisplayKey, (req, res) => {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    const send = (slide) => res.write(`event: slide\ndata: ${JSON.stringify(toPublicSlide(slide))}\n\n`);
    send(queue.current);
    queue.on('slide', send);
    const ping = setInterval(() => res.write(': ping\n\n'), 25_000);
    // The display disconnected: stop sending to it.
    res.on('close', () => {
      clearInterval(ping);
      queue.off('slide', send);
    });
  });

  app.get('/api/photos/:id', requireDisplayKey, (req, res) => {
    const { id } = req.params;
    if (!UUID_RE.test(id) || !db.getPhoto(id)) return res.status(404).json({ error: 'Photo not found.' });
    res.sendFile(photoPath(id), { headers: { 'Cache-Control': 'private, max-age=3600' } });
  });

  // ---- Errors ----------------------------------------------------------------

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ error: `Each photo must be ${config.maxFileMb} MB or smaller.` });
      }
      if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
        return res
          .status(400)
          .json({ error: `You can upload at most ${config.maxFilesPerUpload} photos at a time.` });
      }
      return res.status(400).json({ error: 'The upload was not understood. Please try again.' });
    }
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') {
      return res.status(400).json({ error: 'Invalid request body.' });
    }
    console.error(err);
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  });

  return app;
}

module.exports = { createApp };
