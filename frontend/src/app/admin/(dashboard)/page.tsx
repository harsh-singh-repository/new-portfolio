import Link from "next/link";
import type { Metadata } from "next";

import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { getServerAdmin } from "@/lib/auth-server";
import type { OverviewStats } from "@/lib/api/admin";
import { serverFetchOptional } from "@/lib/server-api";
import { cookies } from "next/headers";

export const metadata: Metadata = { title: "Overview" };

function StatCard({
  label,
  href,
  primary,
  detail,
}: {
  label: string;
  href: string;
  primary: string;
  detail: string;
}) {
  return (
    <Link
      href={href}
      className="group rounded-lg border border-line-subtle bg-surface-raised p-4 transition-colors hover:border-line-default"
    >
      <p className="label-mono text-content-faint">{label}</p>
      <p className="mt-2 text-xl font-semibold tabular-nums text-content-primary">{primary}</p>
      <p className="mt-1 font-mono text-[0.6875rem] text-content-muted">{detail}</p>
    </Link>
  );
}

export default async function AdminOverviewPage() {
  const admin = await getServerAdmin();
  const cookieStore = await cookies();

  const stats = await serverFetchOptional<OverviewStats>("/admin/overview", {
    cookie: cookieStore.toString(),
    noStore: true,
  });

  return (
    <>
      <AdminPageHeader title="Overview" description={`Signed in as ${admin?.email ?? "admin"}.`} />

      {!stats ? (
        <p className="rounded-lg border border-dashed border-line-default px-4 py-6 text-center font-mono text-[0.6875rem] text-content-muted">
          Could not load dashboard statistics. Check that the API is running.
        </p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Projects"
              href="/admin/projects"
              primary={`${stats.projects.published}`}
              detail={`${stats.projects.featured} featured · ${stats.projects.drafts} draft`}
            />
            <StatCard
              label="Blog posts"
              href="/admin/blogs"
              primary={`${stats.blogs.published}`}
              detail={`${stats.blogs.drafts} draft`}
            />
            <StatCard
              label="Components"
              href="/admin/components"
              primary={`${stats.components.published}`}
              detail={`${stats.components.drafts} draft`}
            />
            <StatCard
              label="Social links"
              href="/admin/social-links"
              primary={`${stats.socialLinks.configured}/${stats.socialLinks.total}`}
              detail="with a URL set"
            />
          </div>

          {/* Surfaced only while something is genuinely incomplete, so it is a
              real signal rather than permanent decoration. */}
          {!stats.profile.complete && (
            <section className="mt-6 rounded-lg border border-line-subtle bg-surface-raised p-4">
              <p className="label-mono text-content-secondary">Profile is incomplete</p>
              <p className="mt-2 text-[0.8125rem] leading-relaxed text-content-secondary">
                These fields still show placeholder text on the public site:
              </p>
              <ul className="mt-2.5 flex flex-wrap gap-1.5">
                {stats.profile.missing.map((field) => (
                  <li
                    key={field}
                    className="label-mono rounded border border-line-default px-1.5 py-1 text-content-muted"
                  >
                    {field}
                  </li>
                ))}
              </ul>
              <p className="mt-3 font-mono text-[0.6875rem] text-content-faint">
                Editing arrives in Phase 5.
              </p>
            </section>
          )}
        </>
      )}
    </>
  );
}
