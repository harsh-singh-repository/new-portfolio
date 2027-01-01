import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { formatPostDate, PostCard } from "@/components/blog/post-card";
import { ShareLinks } from "@/components/blog/share-links";
import { TableOfContents } from "@/components/blog/table-of-contents";
import { Container } from "@/components/layout/container";
import { Section } from "@/components/layout/section";
import { Reveal } from "@/components/motion/reveal";
import { fetchBlogBySlugOnServer, fetchRelatedBlogsOnServer } from "@/lib/api/blogs";
import { excerptFromMarkdown, renderMarkdown } from "@/lib/markdown";
import { siteConfig } from "@/lib/site-config";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await fetchBlogBySlugOnServer(slug);

  if (!post) {
    return { title: "Article not found", robots: { index: false, follow: false } };
  }

  // SEO overrides win; otherwise fall back to the article's own summary, and
  // finally to an excerpt of the body.
  const title = post.seoTitle ?? post.title;
  const description = post.seoDescription ?? post.description ?? excerptFromMarkdown(post.content);
  const url = `${siteConfig.url}/blog/${post.slug}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      url,
      title,
      description,
      publishedTime: post.publishedAt ?? undefined,
      modifiedTime: post.updatedAt,
      tags: post.tags.map((tag) => tag.name),
      ...(post.coverImageUrl ? { images: [{ url: post.coverImageUrl }] } : {}),
    },
    twitter: {
      card: post.coverImageUrl ? "summary_large_image" : "summary",
      title,
      description,
      ...(post.coverImageUrl ? { images: [post.coverImageUrl] } : {}),
    },
  };
}

export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params;
  const post = await fetchBlogBySlugOnServer(slug);

  // Covers both a missing slug and an unpublished one — the API returns an
  // identical 404 for each, so this page cannot reveal that a draft exists.
  if (!post) notFound();

  const [{ html, toc }, related] = await Promise.all([
    renderMarkdown(post.content),
    fetchRelatedBlogsOnServer(slug),
  ]);

  const url = `${siteConfig.url}/blog/${post.slug}`;

  return (
    <Container className="pb-4">
      <Link
        href="/blog"
        className="label-mono group mt-10 inline-flex items-center gap-1.5 text-content-muted transition-colors hover:text-content-primary"
      >
        <ArrowLeft
          aria-hidden
          className="size-3 transition-transform duration-200 ease-out-quint group-hover:-translate-x-0.5"
        />
        All articles
      </Link>

      {/* `relative` anchors the contents rail to the article's right margin. */}
      <article className="relative mt-6">
        <Reveal>
          <header>
            <h1 className="text-2xl leading-tight font-semibold tracking-tight text-content-primary">
              {post.title}
            </h1>

            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono text-xs text-content-muted">
              {post.authorName && <span>{post.authorName}</span>}
              <span aria-hidden className="text-content-faint">
                ·
              </span>
              <time dateTime={post.publishedAt ?? undefined}>
                {formatPostDate(post.publishedAt)}
              </time>
              <span aria-hidden className="text-content-faint">
                ·
              </span>
              <span>{post.readingMinutes} min read</span>
            </div>

            {post.tags.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-1">
                {post.tags.map((tag) => (
                  <li key={tag.slug}>
                    <Link
                      href={`/blog?tag=${tag.slug}`}
                      className="label-mono block rounded border border-line-subtle px-1.5 py-1 text-content-faint transition-colors hover:border-line-strong hover:text-content-secondary"
                    >
                      {tag.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            {post.coverImageUrl && (
              <div className="relative mt-6 aspect-16/9 overflow-hidden rounded-lg border border-line-subtle bg-surface-inset">
                <Image
                  src={post.coverImageUrl}
                  alt=""
                  fill
                  priority
                  sizes="(max-width: 768px) 100vw, 736px"
                  className="object-cover"
                />
              </div>
            )}
          </header>
        </Reveal>

        {/*
          Both panels are left outside the reveal deliberately: the rail is
          `sticky`, and a `filter` on an ancestor would make that ancestor its
          containing block, so it would stop sticking to the viewport.
        */}
        <TableOfContents entries={toc} />

        <div className="mt-8">
          {/* Below lg there is no margin to float the rail into. */}
          <TableOfContents entries={toc} variant="inline" />

          {/*
            The HTML comes from `renderMarkdown`, which sanitizes the author's
            markdown before any of our own transformations run. Raw HTML in the
            source is dropped outright rather than merely scrubbed.

            `prose-reveal` blurs each block in as it arrives; see the note in
            globals.css for why it is applied per child and not to the
            container.
          */}
          <div className="prose prose-reveal" dangerouslySetInnerHTML={{ __html: html }} />
        </div>

        <Reveal>
          <footer className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-line-subtle pt-5">
            <ShareLinks url={url} title={post.title} />
            <span className="label-mono text-content-faint">
              Updated {formatPostDate(post.updatedAt)}
            </span>
          </footer>
        </Reveal>
      </article>

      {related.length > 0 && (
        <div className="mt-16">
          <Section id="related" index="—" title="Related">
            <div className="flex flex-col">
              {/*
                The separator classes sit on the Reveal wrapper, not on an
                inner div: the wrapper is the flex child, so `first:`/`last:`
                have to match against it to mean anything.
              */}
              {related.map((item, index) => (
                <Reveal
                  key={item.id}
                  delay={index * 4}
                  className="border-b border-line-subtle py-4 first:pt-0 last:border-0"
                >
                  <PostCard post={item} />
                </Reveal>
              ))}
            </div>
          </Section>
        </div>
      )}
    </Container>
  );
}
