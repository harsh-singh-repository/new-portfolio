import type { Metadata } from "next";
import Link from "next/link";

import { PostCard } from "@/components/blog/post-card";
import { Container } from "@/components/layout/container";
import { PageHeader } from "@/components/layout/page-header";
import { Reveal } from "@/components/motion/reveal";
import { EmptyState } from "@/components/ui/empty-state";
import { fetchAllBlogsOnServer, fetchBlogTagsOnServer } from "@/lib/api/blogs";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Blog",
  description: "Notes on engineering, design decisions and things learned while building.",
};

export default async function BlogPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const activeTag = typeof params.tag === "string" ? params.tag : undefined;

  // All pages: this index has no pagination UI, so a single request would cap
  // the archive at one page and give no indication that it had.
  const [posts, tags] = await Promise.all([
    fetchAllBlogsOnServer({ tag: activeTag }),
    fetchBlogTagsOnServer(),
  ]);

  // The most recent featured post leads, with its cover image; everything
  // else is a compact list. Only applied to the unfiltered view, where a
  // "lead story" means something — inside a tag filter it would just be the
  // first result given special treatment for no reason.
  const lead = activeTag ? undefined : posts.find((post) => post.featured);
  const listed = lead ? posts.filter((post) => post.id !== lead.id) : posts;

  return (
    <Container>
      <PageHeader
        eyebrow="Writing"
        title="Blog"
        description="Notes on engineering, design decisions and the things I learn while building."
      />

      {tags.length > 0 && (
        <nav aria-label="Filter by tag" className="mb-8 flex flex-wrap items-center gap-1.5">
          <Link
            href="/blog"
            className={cn(
              "label-mono rounded border px-2 py-1 transition-colors",
              activeTag
                ? "border-line-subtle text-content-muted hover:border-line-strong hover:text-content-primary"
                : "border-accent-purple/40 bg-accent-purple/10 text-accent-purple-soft",
            )}
          >
            All
          </Link>
          {tags.map((tag) => (
            <Link
              key={tag.slug}
              href={`/blog?tag=${tag.slug}`}
              aria-current={activeTag === tag.slug ? "page" : undefined}
              className={cn(
                "label-mono rounded border px-2 py-1 transition-colors",
                activeTag === tag.slug
                  ? "border-accent-purple/40 bg-accent-purple/10 text-accent-purple-soft"
                  : "border-line-subtle text-content-muted hover:border-line-strong hover:text-content-primary",
              )}
            >
              {tag.name}
              <span className="ml-1.5 text-content-faint">{tag.postCount}</span>
            </Link>
          ))}
        </nav>
      )}

      {posts.length === 0 ? (
        <EmptyState
          title={activeTag ? "Nothing tagged that" : "Nothing published yet"}
          description={
            activeTag
              ? "No published articles carry this tag."
              : "The blog is backed by a CMS rather than files, so new posts appear here without a redeploy."
          }
        />
      ) : (
        <>
          {lead && !activeTag && (
            <Reveal className="mb-8 border-b border-line-subtle pb-8">
              <PostCard post={lead} featured />
            </Reveal>
          )}

          <div className="flex flex-col">
            {/*
              Separator classes belong on the Reveal wrapper. Inside it they
              were on an only child, so `first:` and `last:` matched every row
              — no bottom borders, and no top padding anywhere.
            */}
            {listed.map((post, index) => (
              <Reveal
                key={post.id}
                delay={index * 4}
                className="border-b border-line-subtle py-5 first:pt-0 last:border-0"
              >
                <PostCard post={post} />
              </Reveal>
            ))}
          </div>
        </>
      )}
    </Container>
  );
}
