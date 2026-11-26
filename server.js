const fs = require('node:fs');
const path = require('node:path');
const { loadConfig } = require('./src/config');
const { openDb } = require('./src/db');
const { SlideshowQueue } = require('./src/slideshowQueue');
const { createApp } = require('./src/app');

const config = loadConfig();
fs.mkdirSync(config.dataDir, { recursive: true });

const db = openDb(path.join(config.dataDir, 'app.db'));
const queue = new SlideshowQueue({ slideMs: config.slideSeconds * 1000 });
queue.setMaxListeners(100); // one listener per connected display
const app = createApp({ config, db, queue });

const server = app.listen(config.port, () => {
  const base = `http://localhost:${config.port}`;
  console.log(`Upload page:  ${base}/`);
  console.log(`Display page: ${base}/display?key=${config.displayKey}`);
  if (config.displayKeyGenerated) {
    console.log('DISPLAY_KEY is not set, so a random key was generated for this run. Set it in .env to keep it stable.');
  }
});

function shutdown() {
  queue.stop();
  server.close(() => {
    db.close();
    process.exit(0);
  });
  server.closeAllConnections(); // display pages hold open event streams
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
