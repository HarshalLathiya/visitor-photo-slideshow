const { getSlideshowPhotos } = require("../services/photoService");

async function getSlideshowPhotosController(req, res) {
  try {
    const photos = await getSlideshowPhotos();

    return res.status(200).json({
      success: true,
      data: { photos },
    });
  } catch (error) {
    console.error("Get slideshow photos error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve slideshow photos.",
    });
  }
}

module.exports = { getSlideshowPhotosController };