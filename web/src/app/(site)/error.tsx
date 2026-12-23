"use client";

export default function SiteError() {
  return (
    <div className="min-h-[50vh] flex flex-col items-center justify-center gap-4 text-gray-600">
      <p className="text-xl">Something went wrong on our side.</p>
      <button
        onClick={() => window.location.reload()}
        className="bg-primary text-white px-8 py-3 rounded-full"
      >
        Try again
      </button>
    </div>
  );
}
