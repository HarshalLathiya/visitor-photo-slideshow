import { useRef } from "react";

const MAX_PHOTOS = 5;
const MAX_SIZE = 5 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function PhotoUploader({ photos, setPhotos, disabled }) {
  const inputRef = useRef(null);

  function handleFiles(event) {
    const selected = Array.from(event.target.files || []);
    const errors = [];
    const valid = [];

    for (const file of selected) {
      if (!ACCEPTED_TYPES.includes(file.type)) {
        errors.push(`${file.name}: unsupported file type.`);
        continue;
      }

      if (file.size > MAX_SIZE) {
        errors.push(`${file.name}: exceeds the 5 MB limit.`);
        continue;
      }

      const duplicate = [...photos, ...valid].some(
        (existing) =>
          existing.name === file.name &&
          existing.size === file.size &&
          existing.lastModified === file.lastModified
      );

      if (!duplicate) valid.push(file);
    }

    const combined = [...photos, ...valid];

    if (combined.length > MAX_PHOTOS) {
      errors.push(`Maximum ${MAX_PHOTOS} photos are allowed.`);
      setPhotos(combined.slice(0, MAX_PHOTOS));
    } else {
      setPhotos(combined);
    }

    if (errors.length) {
      window.alert(errors.join("\n"));
    }

    event.target.value = "";
  }

  function removePhoto(index) {
    setPhotos(photos.filter((_, photoIndex) => photoIndex !== index));
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        disabled={disabled || photos.length >= MAX_PHOTOS}
        onChange={handleFiles}
        className="hidden"
      />

      <button
        type="button"
        disabled={disabled || photos.length >= MAX_PHOTOS}
        onClick={() => inputRef.current?.click()}
        className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        Choose Photos
      </button>

      <p className="mt-2 text-xs text-slate-500">
        JPG, JPEG, PNG or WebP • Maximum 5 MB each • Maximum 5 photos
      </p>

      {!!photos.length && (
        <div className="mt-4 space-y-2">
          {photos.map((photo, index) => (
            <div
              key={`${photo.name}-${photo.size}-${photo.lastModified}`}
              className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"
            >
              <span className="truncate text-sm text-slate-700">{photo.name}</span>
              <button
                type="button"
                onClick={() => removePhoto(index)}
                className="ml-3 text-sm font-medium text-red-600"
                disabled={disabled}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}