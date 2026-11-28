const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

async function parseResponse(response) {
  const data = await response.json().catch(() => ({
    success: false,
    message: "Invalid server response.",
  }));

  if (!response.ok) {
    throw new Error(data.message || "Request failed.");
  }

  return data;
}

export async function createVisitor(name) {
  const response = await fetch(`${API_BASE_URL}/visitors`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });

  return parseResponse(response);
}

export async function uploadPhotos({
  visitorId,
  photos,
  consentGiven,
}) {
  const formData = new FormData();
  formData.append("visitorId", visitorId);
  formData.append("consentGiven", String(consentGiven));

  photos.forEach((photo) => {
    formData.append("photos", photo);
  });

  const response = await fetch(`${API_BASE_URL}/photos`, {
    method: "POST",
    body: formData,
  });

  return parseResponse(response);
}