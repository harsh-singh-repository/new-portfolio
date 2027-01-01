import { CalendarClock, Download, Mail, MapPin } from "lucide-react";

import { AvailabilityIndicator } from "@/components/home/availability-indicator";
import { ProfileAvatar } from "@/components/home/profile-avatar";
import { SocialLinks } from "@/components/social-links";
import { Button } from "@/components/ui/button";
import { hasValue, PlaceholderText } from "@/components/ui/placeholder-text";
import type { Profile, SocialLink } from "@/types/content";

/**
 * Hero.
 *
 * Left-aligned and compact by design — no centred headline, no oversized type,
 * no gradient. It reads as the top of a document rather than the top of a
 * landing page.
 */
export function Hero({ profile, socialLinks }: { profile: Profile; socialLinks: SocialLink[] }) {
  const hasEmail = hasValue(profile.email);
  const hasLocation = hasValue(profile.location);

  return (
    <section className="relative pt-12 pb-2" aria-label="Introduction">
      {/* Technical texture, faded out before it reaches the content below. */}
      <div
        aria-hidden
        className="dotted-grid pointer-events-none absolute inset-x-0 -top-14 -z-10 h-64 opacity-70"
      />

      <AvailabilityIndicator status={profile.availability} label={profile.availabilityLabel} />

      <div className="mt-4 flex items-start justify-between gap-6">
        <div className="min-w-0">
          <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight text-content-primary sm:text-3xl">
            {profile.name}
          </h1>
          <p className="mt-1 font-mono text-[0.8125rem] text-accent-purple-soft">{profile.role}</p>
        </div>

        <ProfileAvatar name={profile.name} src={profile.avatarUrl} />
      </div>

      <p className="mt-4 max-w-prose text-sm leading-relaxed text-content-secondary">
        {profile.intro}
      </p>

      {/* Location and email, as technical metadata rather than contact cards. */}
      <dl className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 font-mono text-xs text-content-muted">
        <div className="flex items-center gap-1.5">
          <dt className="sr-only">Location</dt>
          <MapPin aria-hidden className="size-3.5 text-content-faint" />
          <dd>
            <PlaceholderText value={profile.location} fallback="add your location" />
          </dd>
        </div>
        <div className="flex items-center gap-1.5">
          <dt className="sr-only">Email</dt>
          <Mail aria-hidden className="size-3.5 text-content-faint" />
          <dd>
            {hasEmail ? (
              <a
                href={`mailto:${profile.email}`}
                className="transition-colors hover:text-content-primary"
              >
                {profile.email}
              </a>
            ) : (
              <PlaceholderText value={profile.email} fallback="add your email" />
            )}
          </dd>
        </div>
      </dl>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {profile.bookingUrl ? (
          <Button variant="primary" size="md" asChild>
            <a href={profile.bookingUrl} target="_blank" rel="noreferrer noopener">
              <CalendarClock />
              Book a call
            </a>
          </Button>
        ) : (
          <Button
            variant="primary"
            size="md"
            disabled
            title="Add a scheduling link from the admin dashboard"
          >
            <CalendarClock />
            Book a call
          </Button>
        )}

        {profile.resumeUrl ? (
          <Button variant="secondary" size="md" asChild>
            <a href={profile.resumeUrl} download target="_blank" rel="noreferrer noopener">
              <Download />
              Resume
            </a>
          </Button>
        ) : (
          <Button
            variant="secondary"
            size="md"
            disabled
            title="Upload a resume from the admin dashboard"
          >
            <Download />
            Resume
          </Button>
        )}

        <SocialLinks links={socialLinks} className="ml-auto" />
      </div>

      {/* Surfaced only while details are still unset, so the page itself tells
          Harsh what is left to fill in. */}
      {(!hasEmail || !hasLocation || !profile.resumeUrl || !profile.bookingUrl) && (
        <p className="mt-5 rounded-md border border-dashed border-line-default bg-surface-raised/50 px-3 py-2 font-mono text-[0.6875rem] leading-relaxed text-content-muted">
          Some profile details are not set yet. They become editable from the admin dashboard in
          Phase 4.
        </p>
      )}
    </section>
  );
}
