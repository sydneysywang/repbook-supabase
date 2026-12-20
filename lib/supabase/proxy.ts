import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isNetworkError, OFFLINE_HEADER } from "../auth-errors";
import { hasEnvVars } from "../utils";

export async function updateSession(request: NextRequest) {
  // Only the proxy sets this header (below); never trust one sent in.
  request.headers.delete(OFFLINE_HEADER);
  let supabaseResponse = NextResponse.next({
    request,
  });

  // If the env vars are not set, skip proxy check. You can remove this
  // once you setup the project.
  if (!hasEnvVars) {
    return supabaseResponse;
  }

  // With Fluid compute, don't put this client in a global environment
  // variable. Always create a new one on each request.
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Do not run code between createServerClient and
  // supabase.auth.getClaims(). A simple mistake could make it very hard to debug
  // issues with users being randomly logged out.

  // IMPORTANT: If you remove getClaims() and you use server-side rendering
  // with the Supabase client, your users may be randomly logged out.
  const { data, error } = await supabase.auth.getClaims();
  const user = data?.claims;

  // Supabase unreachable (e.g. an expired access token that couldn't be
  // refreshed): the session may be fine, so don't guess either way. The page
  // itself shows a connection message (app/error.tsx); the header tells
  // getCurrentUser() not to try Supabase a second time.
  if (error && isNetworkError(error)) {
    const headers = new Headers(request.headers);
    headers.set(OFFLINE_HEADER, "1");
    const response = NextResponse.next({ request: { headers } });
    supabaseResponse.cookies
      .getAll()
      .forEach((cookie) => response.cookies.set(cookie));
    return response;
  }

  // Optimistic redirects only: the real check is requireUser() in
  // app/(app)/layout.tsx, and RLS guards the data.
  const { pathname } = request.nextUrl;

  // Signed out: app pages go to the login page. Unknown addresses fall
  // through to the public not-found page.
  if (!user && isAppPage(pathname)) {
    return redirectKeepingCookies(request, supabaseResponse, "/auth/login");
  }

  // Signed in: no need to log in or sign up again.
  if (user && (pathname === "/auth/login" || pathname === "/auth/sign-up")) {
    return redirectKeepingCookies(request, supabaseResponse, "/");
  }

  // IMPORTANT: You *must* return the supabaseResponse object as it is.
  // If you're creating a new response object with NextResponse.next() make sure to:
  // 1. Pass the request in it, like so:
  //    const myNewResponse = NextResponse.next({ request })
  // 2. Copy over the cookies, like so:
  //    myNewResponse.cookies.setAll(supabaseResponse.cookies.getAll())
  // 3. Change the myNewResponse object to fit your needs, but avoid changing
  //    the cookies!
  // 4. Finally:
  //    return myNewResponse
  // If this is not done, you may be causing the browser and server to go out
  // of sync and terminate the user's session prematurely!

  return supabaseResponse;
}

// The signed-in pages (app/(app)/). Keep in step with the Pages table in
// AGENTS.md when a section is added.
const APP_SECTIONS = ["/workout", "/history", "/templates", "/about"];

function isAppPage(pathname: string) {
  return (
    pathname === "/" ||
    APP_SECTIONS.some(
      (section) => pathname === section || pathname.startsWith(`${section}/`),
    )
  );
}

// A redirect that carries over any refreshed session cookies, so the browser
// and server stay in sync (see the note above).
function redirectKeepingCookies(
  request: NextRequest,
  supabaseResponse: NextResponse,
  pathname: string,
) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  const response = NextResponse.redirect(url);
  supabaseResponse.cookies
    .getAll()
    .forEach((cookie) => response.cookies.set(cookie));
  return response;
}
