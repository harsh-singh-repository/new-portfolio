import { cookies } from "next/headers";
import type { Metadata } from "next";

import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { IntegrationCard } from "@/components/admin/integration-card";
import type { IntegrationSummary } from "@/lib/api/admin";
import { serverFetchOptional } from "@/lib/server-api";

export const metadata: Metadata = { title: "Integrations" };

export default async function AdminIntegrationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const cookieStore = await cookies();
  const params = await searchParams;

  const integrations = await serverFetchOptional<IntegrationSummary[]>("/admin/integrations", {
    cookie: cookieStore.toString(),
    noStore: true,
  });

  // Set by the Spotify OAuth callback when SPOTIFY_POST_AUTH_REDIRECT points
  // here.
  const spotifyResult = typeof params.spotify === "string" ? params.spotify : null;
  const failureReason = typeof params.reason === "string" ? params.reason : null;

  return (
    <>
      <AdminPageHeader
        title="Integrations"
        description="Connection status for the services that feed the homepage. Credentials live in backend/.env and are never shown here."
      />

      {spotifyResult === "connected" && (
        <p className="mb-4 rounded-md border border-accent-green/30 bg-accent-green/10 px-3 py-2 font-mono text-[0.6875rem] text-accent-green">
          Spotify connected.
        </p>
      )}
      {spotifyResult === "error" && (
        <p className="mb-4 rounded-md border border-accent-red/30 bg-accent-red/10 px-3 py-2 font-mono text-[0.6875rem] leading-relaxed text-accent-red">
          Spotify connection failed{failureReason ? `: ${failureReason}` : "."}
        </p>
      )}

      {!integrations ? (
        <p className="rounded-lg border border-dashed border-line-default px-4 py-6 text-center font-mono text-[0.6875rem] text-content-muted">
          Could not load integration status. Check that the API is running.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {integrations.map((integration) => (
            <IntegrationCard key={integration.provider} integration={integration} />
          ))}
        </div>
      )}

      <p className="mt-6 rounded-md border border-dashed border-line-default px-4 py-3 font-mono text-[0.6875rem] leading-relaxed text-content-muted">
        Credentials are deliberately absent from this page, masked or otherwise. There is no reason
        for a secret to reach the browser, and a masked secret is still a secret with a hint
        attached. Edit them in backend/.env and restart the API.
      </p>
    </>
  );
}
