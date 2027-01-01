import { request } from "@/lib/api-client";
import { fetchAllPages } from "@/lib/api/paginate";
import { serverFetchOptional } from "@/lib/server-api";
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

/** Server reads bypass the data cache for the same reason the rest do. */
export async function fetchBlogsOnServer(params?: BlogListParams): Promise<BlogPostSummary[]> {
  return (
    (await serverFetchOptional<BlogPostSummary[]>(`/blogs${toQuery(params)}`, {
      noStore: true,
    })) ?? []
  );
}

/** Every published post across all pages. Used by the sitemap. */
export function fetchAllBlogsOnServer(params?: BlogListParams): Promise<BlogPostSummary[]> {
  return fetchAllPages((page, pageSize) => fetchBlogsOnServer({ ...params, page, pageSize }));
}

export function fetchBlogBySlugOnServer(slug: string): Promise<BlogPostDetail | null> {
  return serverFetchOptional<BlogPostDetail>(`/blogs/${slug}`, { noStore: true });
}

export async function fetchRelatedBlogsOnServer(slug: string): Promise<BlogPostSummary[]> {
  return (
    (await serverFetchOptional<BlogPostSummary[]>(`/blogs/${slug}/related`, {
      noStore: true,
    })) ?? []
  );
}

export async function fetchBlogTagsOnServer(): Promise<BlogTagWithCount[]> {
  return (await serverFetchOptional<BlogTagWithCount[]>("/blogs/tags", { noStore: true })) ?? [];
}
