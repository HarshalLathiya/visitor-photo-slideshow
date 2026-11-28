const fs = require("fs/promises");

async function deleteUploadedFiles(files = []) {
  for (const file of files) {
    try {
      await fs.unlink(file.path);
    } catch (error) {
      console.error(`Unable to delete uploaded file: ${file.path}`, error.message);
    }
  }
}

module.exports = { deleteUploadedFiles };