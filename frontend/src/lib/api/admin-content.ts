import { apiClient, request } from "@/lib/api-client";
import type { AvailabilityStatus, SocialPlatform } from "@/types/content";

/** Admin content APIs. These see drafts; the public ones never do. */

export type PublishStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export interface AdminProject {
  id: string;
  slug: string;
  name: string;
  description: string;
  longDescription: string | null;
  coverImageUrl: string | null;
  techStack: string[];
  githubUrl: string | null;
  liveUrl: string | null;
  featured: boolean;
  position: number;
  status: PublishStatus;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ProjectInput = Omit<
  AdminProject,
  "id" | "slug" | "publishedAt" | "createdAt" | "updatedAt"
> & { slug?: string };

export function fetchAdminProjects(): Promise<AdminProject[]> {
  return request<AdminProject[]>({ url: "/admin/projects", method: "GET" });
}

export function createAdminProject(input: ProjectInput): Promise<AdminProject> {
  return request<AdminProject>({ url: "/admin/projects", method: "POST", data: input });
}

export function updateAdminProject(
  id: string,
  input: Partial<ProjectInput>,
): Promise<AdminProject> {
  return request<AdminProject>({
    url: `/admin/projects/${id}`,
    method: "PATCH",
    data: input,
  });
}

export function deleteAdminProject(id: string): Promise<{ deleted: boolean }> {
  return request<{ deleted: boolean }>({ url: `/admin/projects/${id}`, method: "DELETE" });
}

export function reorderAdminProjects(
  order: Array<{ id: string; position: number }>,
): Promise<{ reordered: boolean }> {
  return request<{ reordered: boolean }>({
    url: "/admin/projects/reorder",
    method: "PATCH",
    data: { order },
  });
}

export interface AdminProfile {
  id: string;
  name: string;
  role: string;
  intro: string;
  bio: string;
  location: string;
  email: string;
  availability: AvailabilityStatus;
  availabilityLabel: string;
  avatarUrl: string | null;
  resumeUrl: string | null;
  bookingUrl: string | null;
  updatedAt: string;
}

export type ProfileInput = Partial<Omit<AdminProfile, "id" | "updatedAt">>;

export function fetchAdminProfile(): Promise<AdminProfile> {
  return request<AdminProfile>({ url: "/admin/profile", method: "GET" });
}

export function updateAdminProfile(input: ProfileInput): Promise<AdminProfile> {
  return request<AdminProfile>({ url: "/admin/profile", method: "PATCH", data: input });
}

export interface AdminSocialLink {
  platform: SocialPlatform;
  label: string;
  url: string | null;
  position: number;
  visible: boolean;
}

export function fetchAdminSocialLinks(): Promise<AdminSocialLink[]> {
  return request<AdminSocialLink[]>({ url: "/admin/social-links", method: "GET" });
}

export function saveAdminSocialLinks(
  links: Array<{
    platform: SocialPlatform;
    url: string | null;
    visible?: boolean;
    position?: number;
  }>,
): Promise<AdminSocialLink[]> {
  return request<AdminSocialLink[]>({
    url: "/admin/social-links",
    method: "PUT",
    data: { links },
  });
}

export interface UploadResult {
  key: string;
  url: string;
  bytes: number;
  mime: string;
}

/**
 * Upload a file.
 *
 * Uses the Axios instance directly rather than `request`, because the body is
 * `FormData` and the browser must set its own multipart boundary — forcing
 * `application/json` here would corrupt the payload.
 */
export async function uploadFile(
  file: File,
  kind: "image" | "document" = "image",
): Promise<UploadResult> {
  const form = new FormData();
  form.append("kind", kind);
  form.append("file", file);

  const response = await apiClient.post<{ success: boolean; data: UploadResult }>(
    "/admin/uploads",
    form,
    { headers: { "Content-Type": undefined } },
  );

  return response.data.data;
}
