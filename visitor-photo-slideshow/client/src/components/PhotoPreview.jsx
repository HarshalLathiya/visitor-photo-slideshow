import { useEffect, useState } from "react";

function PreviewItem({ file }) {
  const [url, setUrl] = useState("");

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      {url && (
        <img
          src={url}
          alt={file.name}
          className="h-32 w-full object-cover"
        />
      )}
      <div className="p-2">
        <p className="truncate text-xs font-medium text-slate-700">{file.name}</p>
        <p className="text-xs text-slate-400">
          {(file.size / 1024 / 1024).toFixed(2)} MB
        </p>
      </div>
    </div>
  );
}

export default function PhotoPreview({ photos }) {
  if (!photos.length) return null;

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {photos.map((file) => (
        <PreviewItem key={`${file.name}-${file.size}-${file.lastModified}`} file={file} />
      ))}
    </div>
  );
}