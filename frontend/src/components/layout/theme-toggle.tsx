"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";

/**
 * Theme toggle.
 *
 * Which icon shows is decided by CSS from the `.light` class next-themes puts
 * on <html> before first paint — not by React state. That avoids the usual
 * `mounted` flag, the hydration flash it exists to hide, and the cascading
 * render that setting state in an effect causes.
 *
 * The colour transition is opt-in per switch: a class is added to <html> for
 * the duration of the change and removed afterwards, so ordinary hover and
 * focus states keep their own faster timings and nothing animates on load.
 */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();

  function toggle() {
    // `resolvedTheme` is undefined until next-themes initializes. This handler
    // only runs on a real click, long after that, but reading the DOM class is
    // a free and exact fallback.
    const isDark =
      resolvedTheme === undefined
        ? !document.documentElement.classList.contains("light")
        : resolvedTheme === "dark";

    const root = document.documentElement;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      root.classList.add("theme-transition");
      window.setTimeout(() => root.classList.remove("theme-transition"), 260);
    }

    setTheme(isDark ? "light" : "dark");
  }

  return (
    <Button variant="ghost" size="icon-sm" onClick={toggle} aria-label="Toggle colour theme">
      <Sun aria-hidden className="light:hidden" />
      <Moon aria-hidden className="hidden light:block" />
    </Button>
  );
}
