const {
  validateVisitorId,
  validateConsent,
} = require("../validators/photoValidator");

const {
  visitorExists,
  savePhotosMetadata,
} = require("../services/photoService");

const { deleteUploadedFiles } = require("../services/fileService");

async function uploadPhotosController(req, res) {
  const files = req.files || [];

  try {
    const { visitorId, consentGiven } = req.body;

    const visitorValidation = validateVisitorId(visitorId);
    if (!visitorValidation.valid) {
      await deleteUploadedFiles(files);
      return res.status(400).json({
        success: false,
        message: visitorValidation.message,
      });
    }

    const consentValidation = validateConsent(consentGiven);
    if (!consentValidation.valid) {
      await deleteUploadedFiles(files);
      return res.status(400).json({
        success: false,
        message: consentValidation.message,
      });
    }

    if (!files.length) {
      return res.status(400).json({
        success: false,
        message: "At least one photo is required.",
      });
    }

    if (!(await visitorExists(visitorId))) {
      await deleteUploadedFiles(files);
      return res.status(404).json({
        success: false,
        message: "Visitor not found.",
      });
    }

    const savedPhotos = await savePhotosMetadata({
      visitorId,
      files,
    });

    return res.status(201).json({
      success: true,
      message: "Photos uploaded successfully.",
      data: {
        photos: savedPhotos,
      },
    });
  } catch (error) {
    await deleteUploadedFiles(files);
    console.error("Photo upload error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to upload photos.",
    });
  }
}

module.exports = { uploadPhotosController };