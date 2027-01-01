import { Suspense, type ReactNode } from "react";

import { SiteFooter, SiteFooterFallback } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

/**
 * Public site chrome.
 *
 * Scoped to this route group rather than the root layout so the admin
 * dashboard — which has its own header and sidebar — is not wrapped in the
 * public navigation and footer.
 */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {/* Skip link — the first focusable element on every public page. */}
      <a
        href="#main"
        className="label-mono sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:top-3 focus-visible:left-3 focus-visible:z-100 focus-visible:rounded-md focus-visible:border focus-visible:border-line-strong focus-visible:bg-surface-overlay focus-visible:px-3 focus-visible:py-2 focus-visible:text-content-primary"
      >
        Skip to content
      </a>
      <div className="flex min-h-dvh flex-col">
        <SiteHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        {/*
         * The footer's profile read must not gate the page above it. Suspending
         * here lets the header and the page stream while the footer resolves;
         * it sits below the fold, so it fills in unseen.
         */}
        <Suspense fallback={<SiteFooterFallback />}>
          <SiteFooter />
        </Suspense>
      </div>
    </>
  );
}
