const express = require("express");
const {
  createVisitorController,
  getVisitorPhotosController,
} = require("../controllers/visitorController");

const router = express.Router();

router.post("/", createVisitorController);
router.get("/:visitorId/photos", getVisitorPhotosController);

module.exports = router;