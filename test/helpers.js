const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const sharp = require('sharp');
const { openDb } = require('../src/db');
const { SlideshowQueue } = require('../src/slideshowQueue');
const { createApp } = require('../src/app');

const DISPLAY_KEY = 'test-display-key';

function makeTestApp(overrides = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'slideshow-test-'));
  const config = {
    port: 0,
    dataDir,
    displayKey: DISPLAY_KEY,
    slideSeconds: 60,
    maxFileMb: 10,
    maxFilesPerUpload: 10,
    maxPreviousPhotos: 10,
    ...overrides,
  };
  const db = openDb(path.join(dataDir, 'app.db'));
  const queue = new SlideshowQueue({ slideMs: config.slideSeconds * 1000 });
  const app = createApp({ config, db, queue });
  return {
    app,
    db,
    queue,
    config,
    photosDir: path.join(dataDir, 'photos'),
    tmpDir: path.join(dataDir, 'tmp'),
    cleanup() {
      queue.stop();
      db.close();
      fs.rmSync(dataDir, { recursive: true, force: true });
    },
  };
}

function image(format, { width = 640, height = 480, color = '#3366cc' } = {}) {
  return sharp({ create: { width, height, channels: 3, background: color } })[format]().toBuffer();
}

/** A JPEG carrying GPS coordinates in its EXIF block. */
function jpegWithGps() {
  return sharp({ create: { width: 400, height: 300, channels: 3, background: '#888' } })
    .withExif({ IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '12/1 58/1 0/1' } })
    .jpeg()
    .toBuffer();
}

/**
 * A two-frame 1x1 GIF built by hand, converted to an animated WebP.
 * The frames must differ (red, then blue): the WebP encoder merges identical frames.
 */
function animatedWebp() {
  const frame = (lzwByte) => [
    0x21, 0xf9, 0x04, 0x00, 0x0a, 0x00, 0x00, 0x00, // graphic control: 100 ms delay
    0x2c, 0, 0, 0, 0, 0x01, 0, 0x01, 0, 0x00, // image descriptor 1x1
    0x02, 0x02, lzwByte, 0x01, 0x00, // LZW data for one pixel (0x44 = colour 0, 0x4c = colour 1)
  ];
  const gif = Buffer.from([
    ...Buffer.from('GIF89a'), 0x01, 0, 0x01, 0, 0x80, 0, 0, // 1x1, 2-colour global palette
    0xff, 0x00, 0x00, 0x00, 0x00, 0xff,
    0x21, 0xff, 0x0b, ...Buffer.from('NETSCAPE2.0'), 0x03, 0x01, 0, 0, 0x00, // loop forever
    ...frame(0x44), ...frame(0x4c),
    0x3b,
  ]);
  return sharp(gif, { animated: true }).webp().toBuffer();
}

/** Every slide currently on screen or waiting. */
function allSlides(queue) {
  return [queue.current, ...queue.pending].filter(Boolean);
}

module.exports = { makeTestApp, image, jpegWithGps, animatedWebp, allSlides, DISPLAY_KEY };
