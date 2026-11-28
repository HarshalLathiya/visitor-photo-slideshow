import { useEffect, useState } from "react";
import { createVisitor, uploadPhotos } from "../services/api";
import ConsentCheckbox from "../components/ConsentCheckbox";
import LoadingState from "../components/LoadingState";
import PhotoPreview from "../components/PhotoPreview";
import PhotoUploader from "../components/PhotoUploader";

const VISITOR_ID_KEY = "visitorPhotoSlideshowVisitorId";
const VISITOR_NAME_KEY = "visitorPhotoSlideshowVisitorName";

export default function VisitorUpload() {
  const [name, setName] = useState("");
  const [photos, setPhotos] = useState([]);
  const [consentGiven, setConsentGiven] = useState(false);
  const [visitorId, setVisitorId] = useState("");
  const [returningVisitor, setReturningVisitor] = useState(false);
  const [status, setStatus] = useState({ type: "", message: "" });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const savedId = localStorage.getItem(VISITOR_ID_KEY);
    const savedName = localStorage.getItem(VISITOR_NAME_KEY);

    if (savedId) {
      setVisitorId(savedId);
      setReturningVisitor(true);
      if (savedName) setName(savedName);
    }
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setStatus({ type: "", message: "" });

    const trimmedName = name.trim();

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setStatus({
        type: "error",
        message: "Name must contain between 2 and 100 characters.",
      });
      return;
    }

    if (!photos.length) {
      setStatus({ type: "error", message: "Please select at least one photo." });
      return;
    }

    if (!consentGiven) {
      setStatus({
        type: "error",
        message: "Consent is required before uploading photos.",
      });
      return;
    }

    setLoading(true);

    try {
      let activeVisitorId = visitorId;

      if (!activeVisitorId) {
        const visitorResponse = await createVisitor(trimmedName);
        activeVisitorId = visitorResponse.data.visitorId;
        setVisitorId(activeVisitorId);

        localStorage.setItem(VISITOR_ID_KEY, activeVisitorId);
        localStorage.setItem(VISITOR_NAME_KEY, trimmedName);
      } else {
        localStorage.setItem(VISITOR_NAME_KEY, trimmedName);
      }

      await uploadPhotos({
        visitorId: activeVisitorId,
        photos,
        consentGiven: true,
      });

      setStatus({
        type: "success",
        message: "Photos uploaded successfully and added to the slideshow.",
      });

      setPhotos([]);
      setConsentGiven(false);
    } catch (error) {
      setStatus({
        type: "error",
        message: error.message || "Unable to upload photos.",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6">
          <p className="text-sm font-semibold uppercase tracking-widest text-slate-500">
            Visitor Photo Slideshow
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            {returningVisitor ? "Welcome back" : "Welcome"}
          </h1>
          <p className="mt-2 text-slate-600">
            Upload your photos and, with your consent, they will be shown on
            the visitor display.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8"
        >
          {returningVisitor && (
            <div className="rounded-lg bg-slate-900 px-4 py-3 text-sm text-white">
              Returning visitor detected using this browser.
            </div>
          )}

          {status.message && (
            <div
              className={`rounded-lg px-4 py-3 text-sm ${
                status.type === "success"
                  ? "bg-green-50 text-green-700"
                  : "bg-red-50 text-red-700"
              }`}
            >
              {status.message}
            </div>
          )}

          <div>
            <label htmlFor="name" className="mb-2 block text-sm font-medium text-slate-700">
              Visitor Name
            </label>
            <input
              id="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Enter your name"
              disabled={loading}
              maxLength={100}
              className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Photos
            </label>
            <PhotoUploader
              photos={photos}
              setPhotos={setPhotos}
              disabled={loading}
            />
          </div>

          <PhotoPreview photos={photos} />

          <ConsentCheckbox
            checked={consentGiven}
            onChange={setConsentGiven}
          />

          {loading ? (
            <LoadingState message="Uploading photos..." />
          ) : (
            <button
              type="submit"
              className="w-full rounded-lg bg-slate-900 px-5 py-3 font-semibold text-white hover:bg-slate-800"
            >
              Upload Photos
            </button>
          )}
        </form>
      </div>
    </main>
  );
}