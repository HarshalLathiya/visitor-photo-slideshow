export default function LoadingState({ message = "Loading..." }) {
  return (
    <div className="flex items-center justify-center gap-3 py-6 text-slate-600">
      <div className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900" />
      <span>{message}</span>
    </div>
  );
}