import { request } from "@/lib/api-client";
import type { PublishStatus } from "@/lib/api/admin-content";

/** Admin blog APIs. These see drafts; the public ones never do. */

export interface AdminBlog {
  id: string;
  slug: string;
  title: string;
  description: string;
  content: string;
  coverImageUrl: string | null;
  status: PublishStatus;
  publishedAt: string | null;
  readingMinutes: number;
  featured: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  authorName: string | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface BlogInput {
  title: string;
  slug?: string;
  description: string;
  content: string;
  coverImageUrl: string | null;
  tags: string[];
  featured: boolean;
  status: PublishStatus;
  publishedAt?: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
}

export interface AdminTag {
  slug: string;
  name: string;
  count: number;
}

export function fetchAdminBlogs(): Promise<AdminBlog[]> {
  return request<AdminBlog[]>({ url: "/admin/blogs", method: "GET" });
}

export function fetchAdminBlog(id: string): Promise<AdminBlog> {
  return request<AdminBlog>({ url: `/admin/blogs/${id}`, method: "GET" });
}

export function createAdminBlog(input: BlogInput): Promise<AdminBlog> {
  return request<AdminBlog>({ url: "/admin/blogs", method: "POST", data: input });
}

export function updateAdminBlog(id: string, input: Partial<BlogInput>): Promise<AdminBlog> {
  return request<AdminBlog>({ url: `/admin/blogs/${id}`, method: "PATCH", data: input });
}

export function deleteAdminBlog(id: string): Promise<{ deleted: boolean }> {
  return request<{ deleted: boolean }>({ url: `/admin/blogs/${id}`, method: "DELETE" });
}

export function fetchAdminTags(): Promise<AdminTag[]> {
  return request<AdminTag[]>({ url: "/admin/blogs/tags", method: "GET" });
}
