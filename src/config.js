const path = require('node:path');
const crypto = require('node:crypto');

function int(name, fallback, min, max) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max} (got "${raw}")`);
  }
  return n;
}

function loadConfig() {
  let displayKey = process.env.DISPLAY_KEY || '';
  let displayKeyGenerated = false;
  if (!displayKey) {
    displayKey = crypto.randomBytes(16).toString('hex');
    displayKeyGenerated = true;
  }

  return {
    port: int('PORT', 3000, 1, 65535),
    dataDir: path.resolve(process.env.DATA_DIR || './data'),
    displayKey,
    displayKeyGenerated,
    slideSeconds: int('SLIDE_SECONDS', 8, 1, 120),
    maxFileMb: int('MAX_FILE_MB', 10, 1, 50),
    maxFilesPerUpload: int('MAX_FILES_PER_UPLOAD', 10, 1, 50),
    maxPreviousPhotos: int('MAX_PREVIOUS_PHOTOS', 10, 0, 100),
  };
}

module.exports = { loadConfig };
