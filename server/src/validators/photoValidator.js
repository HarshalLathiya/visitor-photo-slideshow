const { validate: isUuid } = require("uuid");

function validateVisitorId(visitorId) {
  if (!visitorId || !isUuid(visitorId)) {
    return { valid: false, message: "Invalid visitor ID." };
  }

  return { valid: true };
}

function validateConsent(consentGiven) {
  if (consentGiven !== true && consentGiven !== "true") {
    return {
      valid: false,
      message: "Photo consent is required.",
    };
  }

  return { valid: true };
}

module.exports = {
  validateVisitorId,
  validateConsent,
};