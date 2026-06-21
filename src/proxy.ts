import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

const PROTECTED_PREFIXES = ["/admin", "/account"];

/**
 * NOTE: Next.js 16 renamed middleware.ts -> proxy.ts (the exported
 * `middleware` function is now `proxy`, default-exported). It runs on the
 * Node.js runtime now, but we still only do the *cheap* check here:
 * getSessionCookie() confirms a session cookie exists, it does not
 * validate it — Better Auth's own docs are explicit that this is not a
 * security boundary by itself. Real validation (and the admin-role check)
 * happens in src/app/admin/layout.tsx and src/app/account/layout.tsx via
 * auth.api.getSession(), which hits the database.
 */
export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  if (!isProtected) {
    return NextResponse.next();
  }

  const sessionCookie = getSessionCookie(request);

  if (!sessionCookie) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/account/:path*"],
};
