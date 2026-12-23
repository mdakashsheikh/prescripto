import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 text-gray-600">
      <h1 className="text-2xl font-medium">Page not found</h1>
      <Link href="/" className="text-primary underline">
        Back to home
      </Link>
    </div>
  );
}
