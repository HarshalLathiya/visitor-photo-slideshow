const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const sharp = require('sharp');
const request = require('supertest');
const { makeTestApp, image, jpegWithGps, animatedWebp, allSlides, DISPLAY_KEY } = require('./helpers');

/** Posts an upload. Pass `name: undefined` or `consent: undefined` to leave that field out. */
function upload(app, options = {}) {
  const { name, consent, code, files = [] } = { name: 'Asha Rao', consent: 'yes', ...options };
  const req = request(app).post('/api/uploads');
  if (name !== undefined) req.field('name', name);
  if (consent !== undefined) req.field('consent', consent);
  if (code !== undefined) req.field('visitorCode', code);
  for (const [buf, filename] of files) req.attach('photos', buf, filename);
  return req;
}

const listPhotos = (ctx) => fs.readdirSync(ctx.photosDir);
const listTmp = (ctx) => fs.readdirSync(ctx.tmpDir);

function fresh(t, overrides) {
  const ctx = makeTestApp(overrides);
  t.after(() => ctx.cleanup());
  return ctx;
}

// ---- Happy path and returning visitors ----------------------------------------

test('a new visitor gets a code and their photo starts playing straight away', async (t) => {
  const ctx = fresh(t);
  const res = await upload(ctx.app, { files: [[await image('jpeg'), 'me.jpg']] }).expect(201);

  assert.equal(res.body.returning, false);
  assert.match(res.body.visitorCode, /^[0-9A-Z]{4}-[0-9A-Z]{4}$/);
  assert.equal(res.body.newPhotos, 1);
  assert.equal(res.body.previousPhotos, 0);
  assert.equal(res.body.startsInSeconds, 0);

  assert.equal(listPhotos(ctx).length, 1);
  assert.equal(ctx.queue.current.isNew, true);
  assert.equal(ctx.queue.current.caption, 'Asha', 'only the first name is shown');
  assert.deepEqual(listTmp(ctx), [], 'temporary upload files are removed');
});

test('a returning visitor sees their new photos followed by their previous ones', async (t) => {
  const ctx = fresh(t);
  const first = await upload(ctx.app, {
    files: [
      [await image('jpeg'), 'a.jpg'],
      [await image('png'), 'b.png'],
    ],
  }).expect(201);
  const oldIds = allSlides(ctx.queue).map((s) => s.photoId);

  const second = await upload(ctx.app, {
    code: first.body.visitorCode.toLowerCase().replace('-', ''), // typed sloppily
    files: [[await image('webp'), 'c.webp']],
  }).expect(201);

  assert.equal(second.body.returning, true);
  assert.equal(second.body.visitorCode, first.body.visitorCode);
  assert.equal(second.body.newPhotos, 1);
  assert.equal(second.body.previousPhotos, 2);

  const slides = allSlides(ctx.queue).slice(2); // after the first visit's two slides
  assert.equal(slides.length, 3);
  assert.equal(slides[0].isNew, true);
  assert.deepEqual(slides.slice(1).map((s) => s.isNew), [false, false]);
  assert.deepEqual(new Set(slides.slice(1).map((s) => s.photoId)), new Set(oldIds));
});

test('previous photos replayed are capped and newest first', async (t) => {
  const ctx = fresh(t, { maxPreviousPhotos: 2 });
  const jpg = await image('jpeg');
  const first = await upload(ctx.app, { files: [[jpg, '1.jpg']] }).expect(201);
  const code = first.body.visitorCode;
  await upload(ctx.app, { code, files: [[jpg, '2.jpg']] }).expect(201);
  await upload(ctx.app, { code, files: [[jpg, '3.jpg']] }).expect(201);
  const fourth = await upload(ctx.app, { code, files: [[jpg, '4.jpg']] }).expect(201);

  assert.equal(fourth.body.previousPhotos, 2);
  const [visit1, visit2, visit3] = allSlides(ctx.queue).filter((s) => s.isNew).map((s) => s.photoId);
  const replay = allSlides(ctx.queue).slice(-2);
  assert.equal(replay.every((s) => !s.isNew), true);
  assert.deepEqual(replay.map((s) => s.photoId), [visit3, visit2], 'newest first');
  assert.equal(replay.some((s) => s.photoId === visit1), false, 'visit 1 is beyond the cap');
});

test('an unknown visitor code is rejected and nothing is saved', async (t) => {
  const ctx = fresh(t);
  const res = await upload(ctx.app, { code: 'ZZZZ-ZZZZ', files: [[await image('jpeg'), 'a.jpg']] }).expect(404);
  assert.match(res.body.error, /visitor code/);
  assert.deepEqual(listPhotos(ctx), []);
  assert.equal(ctx.queue.current, null);
});

// ---- Consent and form validation ----------------------------------------------

test('uploads without consent are refused', async (t) => {
  const ctx = fresh(t);
  for (const consent of [undefined, 'no', '']) {
    const res = await upload(ctx.app, { consent, files: [[await image('jpeg'), 'a.jpg']] }).expect(400);
    assert.match(res.body.error, /agree/);
  }
  assert.deepEqual(listPhotos(ctx), []);
  assert.deepEqual(listTmp(ctx), []);
});

test('a name is required and limited to 50 characters', async (t) => {
  const ctx = fresh(t);
  const jpg = await image('jpeg');
  for (const name of [undefined, '', '   ', 'x'.repeat(51)]) {
    await upload(ctx.app, { name, files: [[jpg, 'a.jpg']] }).expect(400);
  }
  await upload(ctx.app, { name: '  Mei \t Lin  ', files: [[jpg, 'a.jpg']] }).expect(201);
  assert.equal(ctx.queue.current.caption, 'Mei');
});

test('at least one photo is required', async (t) => {
  const ctx = fresh(t);
  const res = await upload(ctx.app).expect(400);
  assert.match(res.body.error, /at least one photo/);
});

// ---- File validation and limits -------------------------------------------------

test('JPEG, PNG and WebP are accepted and stored as resized JPEGs without EXIF', async (t) => {
  const ctx = fresh(t);
  await upload(ctx.app, {
    files: [
      [await image('png', { width: 4000, height: 3000 }), 'big.png'],
      [await image('webp'), 'w.webp'],
      [await jpegWithGps(), 'gps.jpg'],
    ],
  }).expect(201);

  const stored = listPhotos(ctx);
  assert.equal(stored.length, 3);
  for (const file of stored) {
    const meta = await sharp(path.join(ctx.photosDir, file)).metadata();
    assert.equal(meta.format, 'jpeg');
    assert.ok(meta.width <= 1920 && meta.height <= 1080, `${meta.width}x${meta.height}`);
    assert.equal(meta.exif, undefined, 'EXIF (including GPS) is stripped');
  }
  // sanity check that the fixture really had GPS data
  assert.ok((await sharp(await jpegWithGps()).metadata()).exif);
});

test('files are checked by content, not by name or MIME type', async (t) => {
  const ctx = fresh(t);
  const fakes = [
    [Buffer.from('this is not an image'), 'evil.jpg', /not a readable image/],
    [await image('gif'), 'anim.gif', /JPEG, PNG or WebP/],
    [await animatedWebp(), 'anim.webp', /still image/],
    [(await image('jpeg')).subarray(0, 200), 'truncated.jpg', /corrupted|readable/],
  ];
  for (const [buf, filename, message] of fakes) {
    const res = await upload(ctx.app, { files: [[buf, filename]] }).expect(422);
    assert.match(res.body.error, message, filename);
    assert.ok(res.body.error.includes(filename));
  }
  assert.deepEqual(listPhotos(ctx), []);
  assert.deepEqual(listTmp(ctx), []);
});

test('an upload with one bad file saves none of its files', async (t) => {
  const ctx = fresh(t);
  await upload(ctx.app, {
    files: [
      [await image('jpeg'), 'good1.jpg'],
      [Buffer.from('nope'), 'bad.jpg'],
      [await image('png'), 'good2.png'],
    ],
  }).expect(422);
  assert.deepEqual(listPhotos(ctx), []);
  assert.equal(ctx.queue.current, null);
  assert.equal(ctx.db.findVisitorByCodeHash('x'), null);
});

test('files over the size limit are refused with 413 and cleaned up', async (t) => {
  const ctx = fresh(t, { maxFileMb: 1 });
  const res = await upload(ctx.app, {
    files: [
      [await image('jpeg'), 'ok.jpg'],
      [Buffer.alloc(1024 * 1024 + 1, 1), 'huge.jpg'],
    ],
  }).expect(413);
  assert.match(res.body.error, /1 MB/);
  assert.deepEqual(listPhotos(ctx), []);
  assert.deepEqual(listTmp(ctx), []);
});

test('too many files in one upload are refused', async (t) => {
  const ctx = fresh(t, { maxFilesPerUpload: 2 });
  const jpg = await image('jpeg');
  const res = await upload(ctx.app, {
    files: [
      [jpg, '1.jpg'],
      [jpg, '2.jpg'],
      [jpg, '3.jpg'],
    ],
  }).expect(400);
  assert.match(res.body.error, /at most 2 photos/);
  assert.deepEqual(listPhotos(ctx), []);
  assert.deepEqual(listTmp(ctx), []);
});

// ---- Several people uploading at once ---------------------------------------------

test('simultaneous uploads are all saved and queued without interleaving', async (t) => {
  const ctx = fresh(t);
  const jpg = await image('jpeg');
  const visitors = 8;
  const results = await Promise.all(
    Array.from({ length: visitors }, (_, i) =>
      upload(ctx.app, {
        name: `Visitor${i}`,
        files: [
          [jpg, 'a.jpg'],
          [jpg, 'b.jpg'],
        ],
      })
    )
  );

  assert.deepEqual(results.map((r) => r.status), Array(visitors).fill(201));
  assert.equal(new Set(results.map((r) => r.body.visitorCode)).size, visitors, 'codes are unique');
  assert.equal(listPhotos(ctx).length, visitors * 2);

  const slides = allSlides(ctx.queue);
  assert.equal(slides.length, visitors * 2);
  assert.equal(new Set(slides.map((s) => s.photoId)).size, visitors * 2, 'no photo lost or duplicated');
  for (let i = 0; i < slides.length; i += 2) {
    assert.equal(slides[i].visitorId, slides[i + 1].visitorId, "a visitor's photos stay together");
  }
  // reported wait times match the queue order
  const waits = results.map((r) => r.body.startsInSeconds).sort((a, b) => a - b);
  assert.deepEqual(waits, Array.from({ length: visitors }, (_, i) => i * 2 * ctx.config.slideSeconds));
});

// ---- Display access -------------------------------------------------------------------

test('photos are only served with the display key', async (t) => {
  const ctx = fresh(t);
  await upload(ctx.app, { files: [[await image('jpeg'), 'a.jpg']] }).expect(201);
  const url = `/api/photos/${ctx.queue.current.photoId}`;

  await request(ctx.app).get(url).expect(401);
  await request(ctx.app).get(`${url}?key=wrong`).expect(401);
  const ok = await request(ctx.app).get(`${url}?key=${DISPLAY_KEY}`).expect(200);
  assert.equal(ok.headers['content-type'], 'image/jpeg');

  await request(ctx.app).get(`/api/photos/00000000-0000-0000-0000-000000000000?key=${DISPLAY_KEY}`).expect(404);
  await request(ctx.app).get(`/api/photos/..%2Fapp.db?key=${DISPLAY_KEY}`).expect(404);
});

test('the display event stream requires the key and pushes slides as they start', async (t) => {
  const ctx = fresh(t);
  await request(ctx.app).get('/api/display/events?key=wrong').expect(401);

  const server = http.createServer(ctx.app).listen(0);
  t.after(() => server.close());
  await new Promise((r) => server.once('listening', r));
  const { port } = server.address();

  const events = [];
  const res = await new Promise((resolve) =>
    http.get(`http://127.0.0.1:${port}/api/display/events?key=${DISPLAY_KEY}`, resolve)
  );
  t.after(() => res.destroy());
  assert.equal(res.headers['content-type'], 'text/event-stream');
  // Read events with one persistent listener: a stream in flowing mode drops chunks
  // that arrive while no 'data' listener is attached.
  res.setEncoding('utf8');
  let buffer = '';
  let wake = () => {};
  res.on('data', (d) => {
    buffer += d;
    wake();
  });
  const next = async () => {
    for (;;) {
      const i = buffer.indexOf('\n\n');
      if (i !== -1) {
        const block = buffer.slice(0, i);
        buffer = buffer.slice(i + 2);
        const data = block.split('\n').find((l) => l.startsWith('data: '));
        if (data) return JSON.parse(data.slice(6)); // skip keep-alive comments
        continue;
      }
      await new Promise((r) => (wake = r));
    }
  };

  events.push(await next()); // current state on connect: idle
  await upload(ctx.app, { files: [[await image('jpeg'), 'a.jpg']] }).expect(201);
  events.push(await next());

  assert.equal(events[0], null);
  assert.match(events[1].photoUrl, /^\/api\/photos\/[0-9a-f-]{36}$/);
  assert.equal(events[1].caption, 'Asha');
  assert.equal(events[1].durationMs, ctx.config.slideSeconds * 1000);
  assert.equal(Object.hasOwn(events[1], 'visitorId'), false, 'internal ids are not exposed');
});

// ---- Withdrawing consent -------------------------------------------------------------------

test('a visitor can delete all their data with their code', async (t) => {
  const ctx = fresh(t);
  const first = await upload(ctx.app, { files: [[await image('jpeg'), 'a.jpg']] }).expect(201);
  await upload(ctx.app, { name: 'Bo', files: [[await image('jpeg'), 'b.jpg']] }).expect(201);
  const code = first.body.visitorCode;
  const ashaPhoto = ctx.queue.current.photoId;

  const res = await request(ctx.app).post('/api/forget').send({ visitorCode: code }).expect(200);
  assert.equal(res.body.deletedPhotos, 1);

  assert.equal(listPhotos(ctx).length, 1, "only Bo's photo remains");
  assert.equal(ctx.queue.current.caption, 'Bo', 'their slide is taken off screen immediately');
  assert.equal(ctx.db.getPhoto(ashaPhoto), null);
  await request(ctx.app).get(`/api/photos/${ashaPhoto}?key=${DISPLAY_KEY}`).expect(404);
  await upload(ctx.app, { code, files: [[await image('jpeg'), 'c.jpg']] }).expect(404);
});

test('deleting with an unknown or malformed code returns a clean error', async (t) => {
  const ctx = fresh(t);
  const unknown = await request(ctx.app).post('/api/forget').send({ visitorCode: 'ZZZZ-ZZZZ' }).expect(404);
  assert.match(unknown.body.error, /visitor code/);
  await request(ctx.app).post('/api/forget').send({}).expect(404);
  await request(ctx.app).post('/api/forget').set('Content-Type', 'application/json').send('{bad').expect(400);
});
