"use client";

import { ExternalLink, Plus, Star } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { BlogEditor } from "@/components/admin/blog-editor";
import { Button } from "@/components/ui/button";
import { useAdminBlogs, useAdminTags } from "@/hooks/use-admin-blogs";
import type { AdminBlog } from "@/lib/api/admin-blogs";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<AdminBlog["status"], string> = {
  PUBLISHED: "text-accent-green",
  DRAFT: "text-content-muted",
  ARCHIVED: "text-content-faint",
};

function formatDate(iso: string | null): string {
  if (!iso) return "unscheduled";
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function BlogsManager() {
  const { data: posts, isPending, isError } = useAdminBlogs();
  const { data: tags } = useAdminTags();
  const [editing, setEditing] = useState<AdminBlog | null>(null);
  const [creating, setCreating] = useState(false);

  const suggestions = (tags ?? []).map((tag) => tag.name);

  if (isPending) {
    return <p className="font-mono text-[0.6875rem] text-content-muted">Loading articles...</p>;
  }

  if (isError || !posts) {
    return (
      <p className="rounded-lg border border-dashed border-line-default px-4 py-6 text-center font-mono text-[0.6875rem] text-content-muted">
        Could not load articles. Check that the API is running.
      </p>
    );
  }

  if (creating) {
    return <BlogEditor suggestions={suggestions} onClose={() => setCreating(false)} />;
  }

  if (editing) {
    return (
      <BlogEditor
        key={editing.id}
        post={editing}
        suggestions={suggestions}
        onClose={() => setEditing(null)}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <p className="font-mono text-[0.6875rem] text-content-muted">
          {posts.length} article{posts.length === 1 ? "" : "s"}
        </p>
        <Button variant="primary" size="sm" onClick={() => setCreating(true)}>
          <Plus />
          New article
        </Button>
      </div>

      {posts.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line-default px-4 py-8 text-center font-mono text-[0.6875rem] text-content-muted">
          No articles yet. Published ones appear on the blog without a redeploy.
        </p>
      ) : (
        <ul className="rounded-lg border border-line-subtle bg-surface-raised">
          {posts.map((post) => {
            const scheduled =
              post.status === "PUBLISHED" &&
              post.publishedAt !== null &&
              new Date(post.publishedAt) > new Date();

            return (
              <li
                key={post.id}
                className="flex items-center gap-3 border-b border-line-subtle p-3 last:border-0"
              >
                <button
                  type="button"
                  onClick={() => setEditing(post)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="text-sm font-medium text-content-primary">{post.title}</span>
                    {post.featured && (
                      <Star
                        aria-label="Featured"
                        className="size-3 fill-accent-purple text-accent-purple"
                      />
                    )}
                    <span className={cn("label-mono", STATUS_STYLES[post.status])}>
                      {post.status.toLowerCase()}
                    </span>
                    {/* A published-but-future post is live in the database and
                        invisible on the site; saying so avoids a support
                        mystery. */}
                    {scheduled && (
                      <span className="label-mono text-accent-purple-soft">scheduled</span>
                    )}
                  </div>
                  <p className="mt-1 font-mono text-[0.6875rem] text-content-faint">
                    {formatDate(post.publishedAt)} · {post.readingMinutes} min
                    {post.tags.length > 0 && ` · ${post.tags.join(", ")}`}
                  </p>
                </button>

                {post.status === "PUBLISHED" && !scheduled && (
                  <Link
                    href={`/blog/${post.slug}`}
                    target="_blank"
                    aria-label={`View ${post.title} on the site`}
                    className="flex size-7 items-center justify-center rounded text-content-faint transition-colors hover:bg-surface-overlay hover:text-content-primary"
                  >
                    <ExternalLink className="size-3.5" />
                  </Link>
                )}

                <Button variant="ghost" size="sm" onClick={() => setEditing(post)}>
                  Edit
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <p className="font-mono text-[0.6875rem] leading-relaxed text-content-muted">
        Only published articles with a past publication date appear on the site. Setting a future
        date schedules an article.
      </p>
    </div>
  );
}
