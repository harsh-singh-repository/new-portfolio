import { cache } from "react";

import { request } from "@/lib/api-client";
import { fetchAllPages } from "@/lib/api/paginate";
import { CACHE_TAGS, PUBLIC_REVALIDATE_SECONDS } from "@/lib/cache-tags";
import { serverFetchOptional, serverFetchPageOptional, type ServerPage } from "@/lib/server-api";
import type { BlogPostSummary, BlogTag } from "@/types/content";

/** Public blog reads. Only published, non-future-dated posts are returned. */

export interface BlogPostDetail extends BlogPostSummary {
  /** Raw markdown. Rendered and sanitized by `@/lib/markdown`. */
  content: string;
  authorName: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  updatedAt: string;
}

export interface BlogTagWithCount extends BlogTag {
  postCount: number;
}

export interface BlogListParams {
  tag?: string;
  featured?: boolean;
  search?: string;
  page?: number;
  pageSize?: number;
}

function toQuery(params?: BlogListParams): string {
  if (!params) return "";
  const search = new URLSearchParams();
  if (params.tag) search.set("tag", params.tag);
  if (params.featured !== undefined) search.set("featured", String(params.featured));
  if (params.search) search.set("search", params.search);
  if (params.page) search.set("page", String(params.page));
  if (params.pageSize) search.set("pageSize", String(params.pageSize));
  const query = search.toString();
  return query ? `?${query}` : "";
}

export function fetchBlogs(params?: BlogListParams): Promise<BlogPostSummary[]> {
  return request<BlogPostSummary[]>({ url: `/blogs${toQuery(params)}`, method: "GET" });
}

/** One page of posts, pagination metadata included. */
function fetchBlogsPageOnServer(params?: BlogListParams): Promise<ServerPage<BlogPostSummary>> {
  return serverFetchPageOptional<BlogPostSummary>(`/blogs${toQuery(params)}`, {
    revalidate: PUBLIC_REVALIDATE_SECONDS,
    tags: [CACHE_TAGS.blogs],
  });
}

/** Cached and tagged like the rest of the public reads. */
export async function fetchBlogsOnServer(params?: BlogListParams): Promise<BlogPostSummary[]> {
  const { items } = await fetchBlogsPageOnServer(params);
  return items;
}

/** Every published post across all pages. Used by the sitemap. */
export function fetchAllBlogsOnServer(params?: BlogListParams): Promise<BlogPostSummary[]> {
  return fetchAllPages((page, pageSize) => fetchBlogsPageOnServer({ ...params, page, pageSize }));
}

/** Deduplicated per render — `generateMetadata` and the page body both read it. */
export const fetchBlogBySlugOnServer = cache(function fetchBlogBySlugOnServer(
  slug: string,
): Promise<BlogPostDetail | null> {
  return serverFetchOptional<BlogPostDetail>(`/blogs/${slug}`, {
    revalidate: PUBLIC_REVALIDATE_SECONDS,
    tags: [CACHE_TAGS.blogs],
  });
});

export async function fetchRelatedBlogsOnServer(slug: string): Promise<BlogPostSummary[]> {
  return (
    (await serverFetchOptional<BlogPostSummary[]>(`/blogs/${slug}/related`, {
      revalidate: PUBLIC_REVALIDATE_SECONDS,
      tags: [CACHE_TAGS.blogs],
    })) ?? []
  );
}

export async function fetchBlogTagsOnServer(): Promise<BlogTagWithCount[]> {
  return (
    (await serverFetchOptional<BlogTagWithCount[]>("/blogs/tags", {
      revalidate: PUBLIC_REVALIDATE_SECONDS,
      tags: [CACHE_TAGS.blogs],
    })) ?? []
  );
}
