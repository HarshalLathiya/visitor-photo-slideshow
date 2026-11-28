const express = require("express");
const cors = require("cors");
const path = require("path");

const visitorRoutes = require("./routes/visitorRoutes");
const photoRoutes = require("./routes/photoRoutes");
const slideshowRoutes = require("./routes/slideshowRoutes");

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.use(
  "/uploads",
  express.static(path.join(__dirname, "../uploads"))
);

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Server is running.",
  });
});

app.use("/api/visitors", visitorRoutes);
app.use("/api/photos", photoRoutes);
app.use("/api/slideshow", slideshowRoutes);

app.use((error, req, res, next) => {
  if (error instanceof require("multer").MulterError) {
    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({
        success: false,
        message: "Each photo must be 5 MB or smaller.",
      });
    }

    if (error.code === "LIMIT_FILE_COUNT") {
      return res.status(400).json({
        success: false,
        message: "Maximum 5 photos are allowed.",
      });
    }

    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  if (error?.message?.includes("Only JPG")) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  console.error("Unhandled server error:", error);

  return res.status(500).json({
    success: false,
    message: "Internal server error.",
  });
});

module.exports = app;