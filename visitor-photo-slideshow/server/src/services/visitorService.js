const pool = require("../config/database");

async function createVisitor(name) {
  const result = await pool.query(
    `
      INSERT INTO visitors (name)
      VALUES ($1)
      RETURNING id, name, created_at;
    `,
    [name]
  );

  return result.rows[0];
}

module.exports = { createVisitor };