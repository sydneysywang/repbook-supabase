// The four main tabs and which tab each page belongs to (DESIGN.md → App shell).

export type TabHref = "/" | "/workout" | "/history" | "/templates";

export const MAIN_TABS: { href: TabHref; label: string }[] = [
  { href: "/", label: "Home" },
  { href: "/workout", label: "Workout" },
  { href: "/history", label: "History" },
  { href: "/templates", label: "Templates" },
];

/** The tab when `pathname` is exactly a main tab's page, else null. */
export function mainTabAt(pathname: string): TabHref | null {
  return MAIN_TABS.find((tab) => tab.href === pathname)?.href ?? null;
}

/**
 * The tab whose section holds `pathname` (`/history/abc` → `/history`), or
 * null for pages outside the four sections (`/about`).
 */
export function sectionTab(pathname: string): TabHref | null {
  if (pathname === "/") return "/";
  return (
    MAIN_TABS.find(
      (tab) =>
        tab.href !== "/" &&
        (pathname === tab.href || pathname.startsWith(`${tab.href}/`)),
    )?.href ?? null
  );
}
