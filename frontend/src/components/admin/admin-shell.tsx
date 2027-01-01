"use client";

import { LogOut, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { adminNavItems } from "@/components/admin/admin-nav-items";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { useLogout } from "@/hooks/use-auth";
import type { AdminIdentity } from "@/lib/api/auth";
import { cn } from "@/lib/utils";

/**
 * Dashboard chrome: sidebar, header, content area.
 *
 * Denser than the public site — more rows per screen, smaller type — because
 * this is a working surface rather than something to be read.
 */
export function AdminShell({ admin, children }: { admin: AdminIdentity; children: ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [lastPathname, setLastPathname] = useState(pathname);
  const signOut = useLogout();

  // Close the drawer on navigation, adjusted during render rather than in an
  // effect so the stale open state is never committed.
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setMenuOpen(false);
  }

  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  const nav = (
    <ul className="flex flex-col gap-0.5">
      {adminNavItems.map((item) => {
        const active =
          item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);

        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-[0.8125rem] transition-colors",
                active
                  ? "bg-surface-overlay text-content-primary"
                  : "text-content-muted hover:bg-surface-raised hover:text-content-primary",
              )}
            >
              <span>{item.label}</span>
              {item.phase && (
                <span
                  className="label-mono text-content-faint"
                  title={`Editing UI arrives in Phase ${item.phase}`}
                >
                  P{item.phase}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="min-h-dvh">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-line-subtle bg-surface-base/85 backdrop-blur-md">
        <div className="mx-auto flex h-13 max-w-6xl items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon-sm"
              className="lg:hidden"
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              aria-controls="admin-nav"
              aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            >
              {menuOpen ? <X /> : <Menu />}
            </Button>
            <Link href="/admin" className="label-mono text-content-primary">
              HK<span className="text-accent-purple">S</span>
              <span className="ml-2 text-content-faint">admin</span>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden font-mono text-[0.6875rem] text-content-muted sm:inline">
              {admin.email}
            </span>
            <Link
              href="/"
              className="label-mono text-content-muted transition-colors hover:text-content-primary"
            >
              View site
            </Link>
            <ThemeToggle />
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => signOut.mutate()}
              disabled={signOut.isPending}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut />
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-6xl gap-6 px-4 py-6">
        {/* Sidebar */}
        <aside className="hidden w-48 shrink-0 lg:block">
          <nav aria-label="Dashboard" className="sticky top-19">
            {nav}
          </nav>
        </aside>

        <main className="min-w-0 flex-1">{children}</main>
      </div>

      {/* Mobile drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 bg-surface-base/70 backdrop-blur-sm"
            onClick={() => setMenuOpen(false)}
          />
          <nav
            id="admin-nav"
            aria-label="Dashboard"
            className="absolute inset-y-0 left-0 w-60 border-r border-line-default bg-surface-raised p-3"
          >
            <p className="label-mono mb-3 px-2.5 text-content-faint">Navigate</p>
            {nav}
          </nav>
        </div>
      )}
    </div>
  );
}
