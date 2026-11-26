const sharp = require('sharp');

const ALLOWED_FORMATS = new Set(['jpeg', 'png', 'webp']);
// Reject decompression bombs: a small file that claims enormous dimensions.
const MAX_INPUT_PIXELS = 50_000_000;

class InvalidImageError extends Error {}

/**
 * Validates an uploaded file by decoding it (the client-supplied MIME type and
 * extension are not trusted), then re-encodes it as a JPEG sized for a 1080p
 * display. Re-encoding drops all metadata, including EXIF GPS location.
 */
async function processImage(inputPath, outputPath) {
  let meta;
  try {
    meta = await sharp(inputPath, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
  } catch {
    throw new InvalidImageError('is not a readable image');
  }
  if (!ALLOWED_FORMATS.has(meta.format)) {
    throw new InvalidImageError('must be a JPEG, PNG or WebP image');
  }
  if ((meta.pages || 1) > 1) {
    throw new InvalidImageError('must be a still image, not an animation');
  }

  try {
    const info = await sharp(inputPath, { limitInputPixels: MAX_INPUT_PIXELS })
      .rotate() // apply EXIF orientation before the metadata is discarded
      .resize({ width: 1920, height: 1080, fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#000000' })
      .jpeg({ quality: 85, mozjpeg: true })
      .toFile(outputPath);
    return { width: info.width, height: info.height };
  } catch {
    throw new InvalidImageError('is corrupted or too large to process');
  }
}

module.exports = { processImage, InvalidImageError };
