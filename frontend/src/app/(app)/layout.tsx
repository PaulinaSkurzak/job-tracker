import { Suspense } from "react";

import { AppShell, ShellLoading } from "./app-shell";

/**
 * Layout for every logged-in page. The "(app)" folder is a route group: its pages share this layout
 * without "/app" appearing in the URL.
 *
 * The shell reads the current URL (to highlight the sidebar link and to send logged-out visitors to
 * /login?next=...). With Cache Components on, Next.js requires anything that reads the URL to sit
 * inside a Suspense boundary, so pages like /contacts/[id] can still be partly prerendered.
 *
 * The shell also renders no page content until the API confirms who is logged in. That is deliberate, but
 * it means Next.js cannot prerender the pages to check "instant navigation" (a dev-mode check that comes
 * with cacheComponents and partialPrefetching), and dev mode shows "could not validate that a segment has
 * instant navigation". Each page therefore sets `export const instant = false`. It only turns that check
 * off; pages render and prefetch the same as before. It must be on each page.tsx: Next.js reads it from
 * the file directly, and a parent layout's setting does not cover the pages below it.
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<ShellLoading />}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
