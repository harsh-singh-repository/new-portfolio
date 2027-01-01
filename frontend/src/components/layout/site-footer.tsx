import Link from "next/link";

import { Container } from "@/components/layout/container";
import { SocialLinks } from "@/components/social-links";
import { placeholderSocialLinks } from "@/data/placeholder-content";
import { fetchProfileOnServer } from "@/lib/api/content";
import { navItems, siteConfig } from "@/lib/site-config";

const TAGLINE = "Building for the web, one considered detail at a time.";

/**
 * Footer chrome with the identity block left blank.
 *
 * Used as the Suspense fallback in the public layout. The footer needs a
 * profile read, and as part of the shared layout that read otherwise blocks
 * the shell of every public page — including pages that need nothing else from
 * the API. The nav and the framing are static, so only the name and the social
 * links wait, and the reserved heights match the resolved footer to keep the
 * swap from shifting layout.
 */
export function SiteFooterFallback() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-20 border-t border-line-subtle">
      <Container className="py-10">
        <div className="flex flex-col gap-8 sm:flex-row sm:justify-between">
          <div className="max-w-xs">
            {/* Matches the resolved name/tagline/socials block height. */}
            <div aria-hidden className="h-5 w-32 rounded bg-surface-raised" />
            <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-content-muted">{TAGLINE}</p>
            <div aria-hidden className="-ml-1.5 mt-3 h-7 w-28 rounded bg-surface-raised" />
          </div>

          <nav aria-label="Footer">
            <p className="label-mono text-content-faint">Navigate</p>
            <ul className="mt-3 grid grid-cols-2 gap-x-8 gap-y-1.5 sm:grid-cols-1">
              {navItems.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-[0.8125rem] text-content-muted transition-colors hover:text-content-primary"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-line-subtle pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="label-mono text-content-faint">
            © {year} {siteConfig.name}
          </p>
          <p className="label-mono text-content-faint">Next.js · Express · PostgreSQL</p>
        </div>
      </Container>
    </footer>
  );
}

export async function SiteFooter() {
  // Rendered on the server, so the year never goes stale and this costs no
  // client JavaScript. The profile read falls back to placeholders rather
  // than failing, so the footer survives an API outage.
  const year = new Date().getFullYear();
  const payload = await fetchProfileOnServer();
  const socialLinks = payload?.socialLinks ?? placeholderSocialLinks;
  const name = payload?.profile.name ?? siteConfig.name;

  return (
    <footer className="mt-20 border-t border-line-subtle">
      <Container className="py-10">
        <div className="flex flex-col gap-8 sm:flex-row sm:justify-between">
          <div className="max-w-xs">
            <p className="text-sm font-medium text-content-primary">{name}</p>
            <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-content-muted">{TAGLINE}</p>
            <SocialLinks links={socialLinks} size="sm" className="-ml-1.5 mt-3" />
          </div>

          <nav aria-label="Footer">
            <p className="label-mono text-content-faint">Navigate</p>
            <ul className="mt-3 grid grid-cols-2 gap-x-8 gap-y-1.5 sm:grid-cols-1">
              {navItems.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-[0.8125rem] text-content-muted transition-colors hover:text-content-primary"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-line-subtle pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="label-mono text-content-faint">
            © {year} {name}
          </p>
          <p className="label-mono text-content-faint">Next.js · Express · PostgreSQL</p>
        </div>
      </Container>
    </footer>
  );
}
