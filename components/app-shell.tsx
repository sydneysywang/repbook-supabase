"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ClipboardList,
  Dumbbell,
  History,
  House,
  Info,
  type LucideIcon,
} from "lucide-react";

import { LogoutButton } from "@/components/logout-button";
import { RestTimer, useRestTimerShown } from "@/components/rest-timer";
import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/wordmark";
import { MAIN_TABS, mainTabAt, sectionTab, type TabHref } from "@/lib/nav";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const TAB_ICONS: Record<TabHref, LucideIcon> = {
  "/": House,
  "/workout": Dumbbell,
  "/history": History,
  "/templates": ClipboardList,
};

/** The last two main tabs visited, newest first. */
type TabTrail = { last: TabHref | null; before: TabHref | null };

/**
 * True while a workout runs and the user is on another page: the shell then
 * shows the "Workout in progress · Resume" bar and the dot on the Workout tab.
 */
export function useResumeBarShown(): boolean {
  const pathname = usePathname();
  const { activeWorkout } = useStore();
  return activeWorkout !== null && pathname !== "/workout";
}

/**
 * Signed-in frame (DESIGN.md → App shell): phone header + ⓘ and floating
 * bottom dock; laptop top bar with the tabs, About and Sign out; the Back
 * button; a centred content column; the resume bar while a workout runs.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const store = useStore();
  const workoutInProgress = store.activeWorkout !== null;
  const resumeShown = useResumeBarShown();
  // The rest timer lives here, not on /workout, so it keeps counting (and
  // cues at zero) on whichever page the user is on.
  const rest = store.activeWorkout?.rest ?? null;
  const restShown = useRestTimerShown(rest);

  // Remember the main tabs the user came from, so Back returns there rather
  // than following browser history. The layout (and this state) stays
  // mounted across navigations; a reload starts fresh. Updating state while
  // rendering is React's pattern for state that follows a changing value.
  const [trail, setTrail] = useState<TabTrail>({ last: null, before: null });
  const tab = mainTabAt(pathname);
  if (tab && tab !== trail.last) {
    setTrail({ last: tab, before: trail.last });
  }

  const backHref = backTarget(pathname, trail, workoutInProgress);
  const activeTab = sectionTab(pathname);

  return (
    <div className="relative isolate min-h-svh overflow-x-clip">
      {/* Phone header: wordmark + ⓘ (About). */}
      <header className="mx-auto flex max-w-[640px] items-center justify-between border-b border-foreground/15 py-2 pl-6 pr-3 md:hidden">
        <Link href="/" aria-label="Repbook home">
          <Wordmark />
        </Link>
        <Link
          href="/about"
          aria-label="About Repbook"
          aria-current={pathname === "/about" ? "page" : undefined}
          className="flex h-11 w-11 items-center justify-center rounded text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:text-foreground"
        >
          <Info aria-hidden="true" className="size-5" strokeWidth={1.75} />
        </Link>
      </header>

      {/* Laptop top bar: wordmark, tabs, About, Sign out. No box. */}
      <header className="hidden md:block">
        <div className="mx-auto flex max-w-5xl items-center gap-8 border-b border-foreground/15 px-8">
          <Link href="/" aria-label="Repbook home">
            <Wordmark />
          </Link>
          <nav aria-label="Main" className="flex">
            {MAIN_TABS.map(({ href, label }) => (
              <TopBarLink
                key={href}
                href={href}
                label={label}
                icon={TAB_ICONS[href]}
                active={activeTab === href}
                dot={href === "/workout" && resumeShown}
              />
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <TopBarLink
              href="/about"
              label="About"
              icon={Info}
              active={pathname === "/about"}
            />
            <LogoutButton variant="ghost" compact />
          </div>
        </div>
      </header>

      <main
        className={cn(
          "mx-auto w-full max-w-[640px] px-6 pt-6 md:pt-10",
          // Room to scroll the page clear of the floating bars.
          resumeShown
            ? restShown
              ? "pb-72 md:pb-56"
              : "pb-48 md:pb-32"
            : restShown
              ? "pb-60 md:pb-40"
              : "pb-36 md:pb-16",
        )}
      >
        {backHref && (
          <Button variant="outline" size="sm" asChild className="mb-6">
            <Link href={backHref}>
              <ArrowLeft aria-hidden="true" strokeWidth={1.75} />
              Back
            </Link>
          </Button>
        )}
        {children}
      </main>

      {rest && restShown && (
        <RestTimer
          rest={rest}
          aboveResumeBar={resumeShown}
          onAdd={() => store.extendRest(15)}
          onSkip={() => store.skipRest()}
        />
      )}

      {/* Laptop: floating resume bar at the bottom of the column. */}
      {resumeShown && (
        <div className="fixed inset-x-6 bottom-6 z-50 mx-auto hidden max-w-[640px] md:block">
          <ResumeLink className="dock-shadow rounded border border-foreground/10 bg-dock/85 backdrop-blur-md dark:border-foreground/5 dark:bg-dock" />
        </div>
      )}

      {/* Phone: floating bottom dock. */}
      <nav
        aria-label="Main"
        className="dock-shadow fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 mx-auto max-w-[640px] rounded border border-foreground/10 bg-dock/85 backdrop-blur-md dark:border-foreground/5 dark:bg-dock md:hidden"
      >
        {resumeShown && (
          <ResumeLink className="rounded-t border-b border-foreground/10" />
        )}
        <ul className="flex">
          {MAIN_TABS.map(({ href, label }) => {
            const Icon = TAB_ICONS[href];
            const active = activeTab === href;
            const dot = href === "/workout" && resumeShown;
            return (
              <li key={href} className="flex-1">
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative isolate flex min-h-14 flex-col items-center justify-center gap-1 overflow-hidden rounded py-2 text-[0.6875rem] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                    active
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {active && (
                    <>
                      <span
                        aria-hidden="true"
                        className="tab-bloom absolute inset-0 -z-10"
                      />
                      <span
                        aria-hidden="true"
                        className="glow-strip absolute inset-x-3 top-0 h-0.5"
                      />
                    </>
                  )}
                  <span className="relative">
                    <Icon
                      aria-hidden="true"
                      className="size-5"
                      strokeWidth={active ? 2 : 1.5}
                    />
                    {dot && <WorkoutDot className="-right-1 -top-0.5" />}
                  </span>
                  {label}
                  {dot && <span className="sr-only"> (workout in progress)</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

/** "Workout in progress · Resume", linking to /workout. */
function ResumeLink({ className }: { className?: string }) {
  return (
    <Link
      href="/workout"
      className={cn(
        "flex min-h-11 items-center justify-between gap-3 px-4 text-sm transition-colors hover:bg-foreground/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        className,
      )}
    >
      <span className="flex items-center gap-2">
        <span aria-hidden="true" className="relative size-2">
          <WorkoutDot className="inset-0" />
        </span>
        Workout in progress
      </span>
      <span className="flex items-center gap-1 font-medium">
        Resume
        <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
      </span>
    </Link>
  );
}

/** The orange "workout running" dot (thin ink ring in light mode). */
function WorkoutDot({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute size-2 rounded-full bg-glow-orange ring-1 ring-foreground dark:ring-0",
        className,
      )}
    />
  );
}

/** Laptop top-bar link: icon + label, glow strip on the bottom edge when active. */
function TopBarLink({
  href,
  label,
  icon: Icon,
  active,
  dot = false,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  /** The "workout running" dot on the icon. */
  dot?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex h-16 items-center gap-2 px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        active
          ? "text-foreground"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      <span className="relative">
        <Icon aria-hidden="true" className="size-4" strokeWidth={1.75} />
        {dot && <WorkoutDot className="-right-1 -top-1" />}
      </span>
      {label}
      {dot && <span className="sr-only"> (workout in progress)</span>}
      {active && (
        <span
          aria-hidden="true"
          className="glow-strip absolute inset-x-2 -bottom-px h-0.5"
        />
      )}
    </Link>
  );
}

/**
 * Where Back goes, or null when there's no Back button. Main tabs have none,
 * except /workout while a workout runs (going back leaves it running). Other
 * pages return to the main tab the user last came from; opened directly, to
 * their own section's tab (Home for About).
 */
function backTarget(
  pathname: string,
  trail: TabTrail,
  workoutInProgress: boolean,
): TabHref | null {
  if (mainTabAt(pathname)) {
    if (pathname !== "/workout" || !workoutInProgress) return null;
    // On /workout the newest tab is /workout itself: use the one before it.
    const previous = trail.last === "/workout" ? trail.before : trail.last;
    return previous ?? "/";
  }
  return trail.last ?? sectionTab(pathname) ?? "/";
}
