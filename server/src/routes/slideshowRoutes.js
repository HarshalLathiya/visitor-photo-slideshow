const express = require("express");
const {
  getSlideshowPhotosController,
} = require("../controllers/slideshowController");

const router = express.Router();

router.get("/photos", getSlideshowPhotosController);

module.exports = router;