function validateVisitorName(name) {
  if (typeof name !== "string") {
    return { valid: false, message: "Name is required." };
  }

  const trimmed = name.trim();

  if (trimmed.length < 2 || trimmed.length > 100) {
    return {
      valid: false,
      message: "Name must contain between 2 and 100 characters.",
    };
  }

  return { valid: true, value: trimmed };
}

module.exports = { validateVisitorName };