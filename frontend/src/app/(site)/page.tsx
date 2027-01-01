import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { ComponentsPreview } from "@/components/home/components-preview";
import { FeaturedProjects } from "@/components/home/featured-projects";
import { GithubActivity, type GithubActivityState } from "@/components/home/github-activity";
import { Hero } from "@/components/home/hero";
import { SpotifyActivityLive } from "@/components/home/spotify-activity-live";
import { TechStack } from "@/components/home/tech-stack";
import { Container } from "@/components/layout/container";
import { Section } from "@/components/layout/section";
import { Reveal } from "@/components/motion/reveal";
import { placeholderProfile, placeholderSocialLinks } from "@/data/placeholder-content";
import { fetchProfileOnServer, fetchProjectsOnServer } from "@/lib/api/content";
import { fetchGithubSummaryOnServer } from "@/lib/api/github";
import { fetchNowPlayingOnServer } from "@/lib/api/spotify";

/**
 * Title and description follow the live profile.
 *
 * Without this the page title would keep the build-time role from
 * `siteConfig` while the hero showed the edited one — the same inconsistency
 * in two places on one page.
 */
export async function generateMetadata(): Promise<Metadata> {
  const payload = await fetchProfileOnServer();
  const profile = payload?.profile ?? placeholderProfile;

  const title = `${profile.name} — ${profile.role}`;

  return {
    // `absolute` bypasses the root layout's "%s — Name" template, which would
    // otherwise append the name a second time.
    title: { absolute: title },
    description: profile.intro,
    openGraph: { title, description: profile.intro },
    twitter: { title, description: profile.intro },
  };
}

function SectionLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="label-mono group flex items-center gap-1 text-content-muted transition-colors hover:text-content-primary"
    >
      {children}
      <ArrowUpRight
        aria-hidden
        className="size-3 transition-transform duration-200 ease-out-quint group-hover:-translate-y-px group-hover:translate-x-px"
      />
    </Link>
  );
}

export default async function HomePage() {
  /**
   * Every read is optional and none of them throw, so no integration or API
   * outage can stop the homepage from rendering.
   *
   * Fetched in parallel: the four are independent, and awaiting them in
   * sequence would make the slowest one the floor for all of them.
   */
  const [spotify, github, profilePayload, featuredProjects] = await Promise.all([
    fetchNowPlayingOnServer(),
    fetchGithubSummaryOnServer(),
    fetchProfileOnServer(),
    fetchProjectsOnServer({ featured: true }),
  ]);

  const githubState: GithubActivityState = github.status;

  /**
   * The placeholders are now a fallback for an unreachable API, not the
   * source of truth. Falling back keeps the homepage renderable during a
   * backend restart instead of showing an error page.
   */
  const profile = profilePayload?.profile ?? placeholderProfile;
  const socialLinks = profilePayload?.socialLinks ?? placeholderSocialLinks;
  const featured = [...featuredProjects].sort((a, b) => a.position - b.position);

  return (
    <Container className="pb-4">
      <Hero profile={profile} socialLinks={socialLinks} />

      <div className="mt-16 flex flex-col gap-16">
        <Reveal>
          <Section id="stack" index="01" title="Stack">
            <TechStack />
          </Section>
        </Reveal>

        <Section
          id="projects"
          index="02"
          title="Projects"
          action={<SectionLink href="/projects">All projects</SectionLink>}
        >
          <FeaturedProjects projects={featured} />
        </Section>

        <Section
          id="components"
          index="03"
          title="Components"
          action={<SectionLink href="/components">Explore components</SectionLink>}
        >
          <ComponentsPreview />
        </Section>

        <Section id="activity" index="04" title="Activity">
          <div className="flex flex-col gap-3">
            <Reveal>
              <GithubActivity
                state={githubState}
                profile={github.profile}
                contributions={github.contributions}
                repositories={github.repositories.slice(0, 4)}
              />
            </Reveal>
            <Reveal delay={6}>
              <SpotifyActivityLive initialData={spotify} />
            </Reveal>
          </div>
        </Section>
      </div>
    </Container>
  );
}
