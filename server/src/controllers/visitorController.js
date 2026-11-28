const { validateVisitorName } = require("../validators/visitorValidator");
const { createVisitor } = require("../services/visitorService");
const { getPhotosByVisitorId } = require("../services/photoService");
const { validateVisitorId } = require("../validators/photoValidator");

async function createVisitorController(req, res) {
  try {
    const validation = validateVisitorName(req.body.name);

    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        message: validation.message,
      });
    }

    const visitor = await createVisitor(validation.value);

    return res.status(201).json({
      success: true,
      message: "Visitor created successfully.",
      data: {
        visitorId: visitor.id,
        name: visitor.name,
      },
    });
  } catch (error) {
    console.error("Create visitor error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create visitor.",
    });
  }
}

async function getVisitorPhotosController(req, res) {
  const validation = validateVisitorId(req.params.visitorId);

  if (!validation.valid) {
    return res.status(400).json({
      success: false,
      message: validation.message,
    });
  }

  try {
    const photos = await getPhotosByVisitorId(req.params.visitorId);

    return res.status(200).json({
      success: true,
      data: { photos },
    });
  } catch (error) {
    console.error("Get visitor photos error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve visitor photos.",
    });
  }
}

module.exports = {
  createVisitorController,
  getVisitorPhotosController,
};