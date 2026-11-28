const express = require("express");
const upload = require("../middleware/uploadMiddleware");
const { uploadPhotosController } = require("../controllers/photoController");

const router = express.Router();

router.post("/", upload.array("photos", 5), uploadPhotosController);

module.exports = router;