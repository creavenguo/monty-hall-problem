import { NextResponse, type NextRequest } from "next/server";
import { hasLocale, LANGUAGE_COOKIE, pickLocale } from "@/lib/i18n";

// Sends visitors of "/" to the page in the language they chose before with the language switcher, or else in
// their browser's language, e.g. /en.
export function proxy(request: NextRequest) {
  const chosen = request.cookies.get(LANGUAGE_COOKIE)?.value;
  const url = request.nextUrl.clone();
  url.pathname = `/${chosen && hasLocale(chosen) ? chosen : pickLocale(request.headers.get("accept-language"))}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/"], // only the bare address: every page already has its language in its path
};
