import { useCallback, useEffect, useMemo, useState } from "react";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

const SERVER_BASE_URL = API_BASE_URL.replace(/\/api\/?$/, "");
const SLIDE_DURATION = 5000;
const REFRESH_INTERVAL = 10000;

export default function Slideshow() {
  const [photos, setPhotos] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPhotos = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/slideshow/photos`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load slideshow photos.");
      }

      const incoming = data.data?.photos || [];

      setPhotos((previous) => {
        const previousIds = previous.map((photo) => photo.id).join(",");
        const incomingIds = incoming.map((photo) => photo.id).join(",");
        return previousIds === incomingIds ? previous : incoming;
      });

      setCurrentIndex((previous) =>
        incoming.length ? Math.min(previous, incoming.length - 1) : 0
      );
      setError("");
    } catch (requestError) {
      console.error("Slideshow loading error:", requestError);
      setError(requestError.message || "Unable to load slideshow photos.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPhotos();
    const timer = setInterval(loadPhotos, REFRESH_INTERVAL);
    return () => clearInterval(timer);
  }, [loadPhotos]);

  useEffect(() => {
    if (photos.length <= 1) return;

    const timer = setInterval(() => {
      setCurrentIndex((previous) => (previous + 1) % photos.length);
    }, SLIDE_DURATION);

    return () => clearInterval(timer);
  }, [photos.length]);

  const currentPhoto = photos[currentIndex];

  const imageUrl = useMemo(() => {
    if (!currentPhoto?.storage_path) return "";
    return `${SERVER_BASE_URL}${currentPhoto.storage_path}`;
  }, [currentPhoto]);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-black text-white">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-slate-700 border-t-white" />
          <p>Loading visitor photos...</p>
        </div>
      </main>
    );
  }

  if (!photos.length) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-black text-white">
        <div className="px-6 text-center">
          <div className="mb-5 text-6xl">📷</div>
          <h1 className="text-3xl font-semibold">Waiting for Visitor Photos</h1>
          <p className="mt-3 text-slate-400">
            New photos will appear automatically.
          </p>
          {error && <p className="mt-4 text-sm text-red-400">{error}</p>}
        </div>
      </main>
    );
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-black text-white">
      <div className="absolute inset-0 flex items-center justify-center">
        <img
          src={imageUrl}
          alt={currentPhoto.original_filename || "Visitor photo"}
          className="h-full w-full object-contain"
          onError={() => setError("Unable to display this photo.")}
        />
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent px-8 pb-8 pt-28">
        <div className="flex items-end justify-between gap-6">
          <div>
            <p className="text-sm uppercase tracking-widest text-slate-300">
              Visitor
            </p>
            <h1 className="mt-1 text-3xl font-semibold">
              {currentPhoto.visitor_name}
            </h1>
          </div>
          <div className="text-sm text-slate-300">
            {currentIndex + 1} / {photos.length}
          </div>
        </div>
      </div>

      {error && (
        <div className="absolute left-6 top-6 rounded-lg bg-red-950/80 px-4 py-3 text-sm">
          {error}
        </div>
      )}
    </main>
  );
}