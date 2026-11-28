const pool = require("../config/database");

async function visitorExists(visitorId) {
  const result = await pool.query(
    "SELECT 1 FROM visitors WHERE id = $1",
    [visitorId]
  );

  return result.rowCount > 0;
}

async function savePhotosMetadata({ visitorId, files }) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const savedPhotos = [];

    for (const file of files) {
      const result = await client.query(
        `
          INSERT INTO photos (
            visitor_id,
            original_filename,
            stored_filename,
            mime_type,
            file_size,
            storage_path,
            consent_given
          )
          VALUES ($1, $2, $3, $4, $5, $6, TRUE)
          RETURNING
            id,
            visitor_id,
            original_filename,
            mime_type,
            file_size,
            storage_path,
            created_at;
        `,
        [
          visitorId,
          file.originalname,
          file.filename,
          file.mimetype,
          file.size,
          `/uploads/${file.filename}`,
        ]
      );

      savedPhotos.push(result.rows[0]);
    }

    await client.query("COMMIT");
    return savedPhotos;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function getPhotosByVisitorId(visitorId) {
  const result = await pool.query(
    `
      SELECT
        id,
        visitor_id,
        original_filename,
        mime_type,
        storage_path,
        created_at
      FROM photos
      WHERE visitor_id = $1
        AND consent_given = TRUE
      ORDER BY created_at ASC;
    `,
    [visitorId]
  );

  return result.rows;
}

async function getSlideshowPhotos() {
  const result = await pool.query(
    `
      SELECT
        p.id,
        p.visitor_id,
        v.name AS visitor_name,
        p.original_filename,
        p.mime_type,
        p.storage_path,
        p.created_at
      FROM photos p
      INNER JOIN visitors v
        ON v.id = p.visitor_id
      WHERE p.consent_given = TRUE
      ORDER BY p.created_at ASC;
    `
  );

  return result.rows;
}

module.exports = {
  visitorExists,
  savePhotosMetadata,
  getPhotosByVisitorId,
  getSlideshowPhotos,
};