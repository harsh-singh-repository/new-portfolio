"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { Container } from "@/components/layout/container";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { navItems } from "@/lib/site-config";
import { cn } from "@/lib/utils";

/** A nav item is active on its own route and on anything nested beneath it. */
function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader() {
  const pathname = usePathname();
  const prefersReducedMotion = useReducedMotion();
  const [menuOpen, setMenuOpen] = useState(false);
  const [lastPathname, setLastPathname] = useState(pathname);

  // Close the mobile menu on navigation, otherwise it stays open over the new
  // page. Adjusted during render rather than in an effect: React re-runs this
  // component immediately without committing the stale open menu, whereas an
  // effect would paint it once and then close it.
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setMenuOpen(false);
  }

  // Prevent the page behind the open mobile menu from scrolling.
  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-50 border-b border-line-subtle bg-surface-base/80 backdrop-blur-md">
      <Container className="flex h-14 items-center justify-between gap-4">
        <Link
          href="/"
          className="label-mono shrink-0 text-content-primary transition-opacity hover:opacity-70"
          aria-label="Harsh Kumar Singh — home"
        >
          HK<span className="text-accent-purple">S</span>
        </Link>

        {/* Desktop navigation */}
        <nav aria-label="Main" className="hidden sm:block">
          <ul className="flex items-center gap-1">
            {navItems.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href} className="relative">
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group relative block px-2.5 py-1.5 text-[0.8125rem] transition-colors",
                      active
                        ? "text-content-primary"
                        : "text-content-muted hover:text-content-primary",
                    )}
                  >
                    {item.label}

                    {/* Hover underline: grows from the centre. Sits beneath the
                        active indicator so the two never double up. */}
                    <span
                      aria-hidden
                      className={cn(
                        "absolute inset-x-2.5 -bottom-px h-px origin-center scale-x-0 bg-line-strong",
                        "transition-transform duration-200 ease-out-quint",
                        !active && "group-hover:scale-x-100",
                      )}
                    />

                    {/* Active indicator. The shared layoutId slides it between
                        items on navigation rather than cross-fading. */}
                    {active &&
                      (prefersReducedMotion ? (
                        <span
                          aria-hidden
                          className="absolute inset-x-2.5 -bottom-px h-px bg-accent-purple"
                        />
                      ) : (
                        <motion.span
                          aria-hidden
                          layoutId="nav-active-underline"
                          className="absolute inset-x-2.5 -bottom-px h-px bg-accent-purple"
                          transition={{ type: "spring", stiffness: 420, damping: 34 }}
                        />
                      ))}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex shrink-0 items-center gap-1">
          <ThemeToggle />
          <Button
            variant="ghost"
            size="icon-sm"
            className="sm:hidden"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
          >
            {menuOpen ? <X /> : <Menu />}
          </Button>
        </div>
      </Container>

      {/* Mobile navigation */}
      <AnimatePresence initial={false}>
        {menuOpen && (
          <motion.nav
            id="mobile-nav"
            aria-label="Main"
            className="overflow-hidden border-t border-line-subtle bg-surface-base sm:hidden"
            initial={prefersReducedMotion ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <Container className="py-2">
              <ul className="flex flex-col">
                {navItems.map((item) => {
                  const active = isActive(pathname, item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex items-center gap-2 border-l-2 py-2 pl-3 text-sm transition-colors",
                          active
                            ? "border-accent-purple text-content-primary"
                            : "border-transparent text-content-muted hover:border-line-strong hover:text-content-primary",
                        )}
                      >
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </Container>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
