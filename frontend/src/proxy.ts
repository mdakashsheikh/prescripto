import { NextResponse, type NextRequest } from "next/server";

/** Next.js answers 500 to addresses it can't decode, like /doctors/%E0. */
export function proxy(request: NextRequest) {
  try {
    decodeURIComponent(request.nextUrl.pathname);
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}

export const config = { matcher: "/((?!api/|_next/).*)" };
