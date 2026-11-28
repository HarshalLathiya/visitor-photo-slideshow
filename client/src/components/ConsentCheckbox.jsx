export default function ConsentCheckbox({ checked, onChange }) {
  return (
    <label className="flex cursor-pointer gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 h-4 w-4"
      />
      <span className="text-sm leading-6 text-slate-700">
        I consent to my uploaded photos being displayed publicly on the
        visitor slideshow screen.
      </span>
    </label>
  );
}