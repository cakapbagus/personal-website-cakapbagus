import { NextResponse, type NextRequest } from "next/server";

// English lives at the root without a prefix; Indonesian under /id.
// Internally every page is rendered from app/[locale]/..., so unprefixed
// paths are rewritten to /en/... and explicit /en/... is redirected to the root.
export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  if (pathname === "/en" || pathname.startsWith("/en/")) {
    const url = req.nextUrl.clone();
    url.pathname = pathname.slice(3) || "/";
    url.search = search;
    return NextResponse.redirect(url, 308);
  }

  if (pathname === "/id" || pathname.startsWith("/id/")) return NextResponse.next();

  const url = req.nextUrl.clone();
  url.pathname = `/en${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/((?!_next/|p/|sitemap\\.xml|robots\\.txt|favicon\\.ico|icon\\.svg|.*\\.[a-zA-Z0-9]+$).*)"],
};
