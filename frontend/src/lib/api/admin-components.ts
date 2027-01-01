import { request } from "@/lib/api-client";
import type { PublishStatus } from "@/lib/api/admin-content";
import type { ComponentCategory } from "@/types/content";

/** Admin component metadata APIs. Implementations are never stored here. */

export interface AdminComponent {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: ComponentCategory;
  registryRef: string;
  dependencies: string[];
  installCommand: string | null;
  usageExample: string | null;
  previewConfig: unknown;
  status: PublishStatus;
  featured: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface ComponentInput {
  name: string;
  slug?: string;
  description: string;
  category: ComponentCategory;
  registryRef: string;
  dependencies: string[];
  installCommand: string | null;
  usageExample: string | null;
  previewConfig: unknown;
  status: PublishStatus;
  featured: boolean;
  position: number;
}

export function fetchAdminComponents(): Promise<AdminComponent[]> {
  return request<AdminComponent[]>({ url: "/admin/components", method: "GET" });
}

export function createAdminComponent(input: ComponentInput): Promise<AdminComponent> {
  return request<AdminComponent>({ url: "/admin/components", method: "POST", data: input });
}

export function updateAdminComponent(
  id: string,
  input: Partial<ComponentInput>,
): Promise<AdminComponent> {
  return request<AdminComponent>({
    url: `/admin/components/${id}`,
    method: "PATCH",
    data: input,
  });
}

export function deleteAdminComponent(id: string): Promise<{ deleted: boolean }> {
  return request<{ deleted: boolean }>({
    url: `/admin/components/${id}`,
    method: "DELETE",
  });
}
