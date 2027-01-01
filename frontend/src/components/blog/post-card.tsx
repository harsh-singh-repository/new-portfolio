import Image from "next/image";
import Link from "next/link";

import type { BlogPostSummary } from "@/types/content";

/** Short, locale-stable date. Server-rendered, so it cannot hydrate-mismatch. */
export function formatPostDate(iso: string | null): string {
  if (!iso) return "Draft";
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function PostCard({
  post,
  featured = false,
}: {
  post: BlogPostSummary;
  featured?: boolean;
}) {
  return (
    <article className="group relative">
      <Link href={`/blog/${post.slug}`} className="block">
        {featured && post.coverImageUrl && (
          <div className="relative mb-3 aspect-16/9 overflow-hidden rounded-lg border border-line-subtle bg-surface-inset">
            <Image
              src={post.coverImageUrl}
              alt=""
              fill
              sizes="(max-width: 768px) 100vw, 736px"
              className="object-cover transition-transform duration-500 ease-out-quint group-hover:scale-[1.02]"
            />
          </div>
        )}

        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="text-sm font-medium text-content-primary transition-colors group-hover:text-accent-purple-soft">
            {post.title}
          </h2>
          <span className="label-mono text-content-faint">
            {formatPostDate(post.publishedAt)} · {post.readingMinutes} min
          </span>
        </div>

        <p className="mt-1.5 text-xs leading-relaxed text-content-muted">{post.description}</p>
      </Link>

      {post.tags.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1">
          {post.tags.map((tag) => (
            <li key={tag.slug}>
              {/* Separate link, outside the card link: nesting anchors is
                  invalid and breaks keyboard navigation. */}
              <Link
                href={`/blog?tag=${tag.slug}`}
                className="label-mono relative z-10 block rounded border border-line-subtle px-1.5 py-1 text-content-faint transition-colors hover:border-line-strong hover:text-content-secondary"
              >
                {tag.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
