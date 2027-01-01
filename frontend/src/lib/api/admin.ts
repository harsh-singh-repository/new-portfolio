import { request } from "@/lib/api-client";

/** Dashboard read models. Admin-only, so these include unpublished counts. */

export interface OverviewStats {
  projects: { total: number; published: number; drafts: number; featured: number };
  blogs: { total: number; published: number; drafts: number };
  components: { total: number; published: number; drafts: number };
  socialLinks: { total: number; configured: number };
  profile: { complete: boolean; missing: string[] };
}

export interface IntegrationSummary {
  provider: "GITHUB" | "SPOTIFY";
  configured: boolean;
  connected: boolean;
  status: string;
  accountLabel: string | null;
  lastSyncedAt: string | null;
  lastError: string | null;
  /**
   * Connected on a grant that predates the scopes the site now uses — reads
   * work, playback commands are refused. Nothing else reports this: `connected`
   * is true and `lastError` is empty.
   */
  needsReauthorization?: boolean;
}

export function fetchOverview(): Promise<OverviewStats> {
  return request<OverviewStats>({ url: "/admin/overview", method: "GET" });
}

export function fetchIntegrations(): Promise<IntegrationSummary[]> {
  return request<IntegrationSummary[]>({ url: "/admin/integrations", method: "GET" });
}
