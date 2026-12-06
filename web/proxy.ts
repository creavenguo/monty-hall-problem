import { NextResponse, type NextRequest } from "next/server";
import { pickLocale } from "@/lib/i18n";

// Sends visitors of "/" to the page in their browser's language, e.g. /en.
export function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();
  url.pathname = `/${pickLocale(request.headers.get("accept-language"))}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/"], // only the bare address: every page already has its language in its path
};
