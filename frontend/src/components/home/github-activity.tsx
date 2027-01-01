import { SiGithub } from "@icons-pack/react-simple-icons";
import { ArrowUpRight, GitFork, Star } from "lucide-react";
import Image from "next/image";

import { Skeleton } from "@/components/ui/skeleton";
import type { GithubContributions, GithubProfile, GithubRepository } from "@/types/content";
import { cn } from "@/lib/utils";

/**
 * GitHub activity.
 *
 * Every square comes from `contributions.weeks` — nothing is hardcoded, and
 * when there is no data the component says so rather than rendering a
 * plausible-looking grid. The token lives only on the backend; this
 * component receives mapped DTOs.
 */

export type GithubActivityState = "loading" | "ready" | "unavailable" | "not-configured";

/** Level 0 is an empty cell; 1-4 ramp through the accent. */
const LEVEL_FILL = [
  "bg-line-subtle",
  "bg-accent-purple/25",
  "bg-accent-purple/45",
  "bg-accent-purple/70",
  "bg-accent-purple",
] as const;

/** Month labels, positioned at the week where each month first appears. */
function monthLabels(contributions: GithubContributions) {
  const labels: Array<{ index: number; label: string }> = [];
  let lastMonth = -1;

  contributions.weeks.forEach((week, index) => {
    const first = week.days[0];
    if (!first) return;

    const month = new Date(first.date).getMonth();
    if (month !== lastMonth) {
      lastMonth = month;
      labels.push({
        index,
        label: new Date(first.date).toLocaleDateString("en-GB", { month: "short" }),
      });
    }
  });

  /*
   * Two labels closer than three columns would overlap, so one has to go.
   *
   * Drop the earlier one. The calendar starts mid-week, so column 0 often
   * holds a two-day sliver of the previous month; keeping that and dropping
   * the full month beside it loses the more useful label — which is how
   * January disappeared from a calendar that ran Dec → Dec.
   */
  return labels.filter((entry, i) => {
    const next = labels[i + 1];
    return !next || next.index - entry.index >= 3;
  });
}

function ContributionGrid({ contributions }: { contributions: GithubContributions }) {
  const labels = monthLabels(contributions);

  return (
    <div className="overflow-x-auto pb-1">
      <div className="min-w-fit">
        {/* Month scale, aligned to the 12px column pitch. */}
        <div className="relative mb-1 h-3">
          {labels.map((entry) => (
            <span
              key={`${entry.label}-${entry.index}`}
              className="label-mono absolute top-0 text-content-faint"
              style={{ left: `${entry.index * 12}px` }}
            >
              {entry.label}
            </span>
          ))}
        </div>

        <div
          className="flex gap-[3px]"
          role="img"
          aria-label={`${contributions.totalContributions} contributions in the last year`}
        >
          {contributions.weeks.map((week, weekIndex) => (
            <div key={weekIndex} className="flex flex-col gap-[3px]">
              {week.days.map((day) => (
                <span
                  key={day.date}
                  title={`${day.count} contribution${day.count === 1 ? "" : "s"} on ${day.date}`}
                  className={cn("size-[9px] shrink-0 rounded-[2px]", LEVEL_FILL[day.level])}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Inert placeholder. Uniform and dimmed so it reads as an empty frame. */
function EmptyGrid() {
  return (
    <div className="overflow-x-auto pb-1" aria-hidden>
      <div className="flex gap-[3px] opacity-40">
        {Array.from({ length: 53 }, (_, weekIndex) => (
          <div key={weekIndex} className="flex flex-col gap-[3px]">
            {Array.from({ length: 7 }, (_, dayIndex) => (
              <span key={dayIndex} className="size-[9px] shrink-0 rounded-[2px] bg-line-subtle" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function Notice({ children }: { children: string }) {
  return (
    <p className="mt-3 font-mono text-[0.6875rem] leading-relaxed text-content-muted">{children}</p>
  );
}

function RepositoryRow({ repository }: { repository: GithubRepository }) {
  return (
    <li>
      <a
        href={repository.htmlUrl}
        target="_blank"
        rel="noreferrer noopener"
        className="group flex items-start justify-between gap-3 rounded-md px-2 py-1.5 transition-colors hover:bg-surface-overlay"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate font-mono text-xs text-content-secondary transition-colors group-hover:text-content-primary">
              {repository.name}
            </span>
            <ArrowUpRight
              aria-hidden
              className="size-3 shrink-0 text-content-faint opacity-0 transition-opacity group-hover:opacity-100"
            />
          </div>
          {repository.description && (
            <p className="mt-0.5 truncate text-[0.6875rem] text-content-muted">
              {repository.description}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2.5 font-mono text-[0.6875rem] text-content-faint">
          {repository.language && <span>{repository.language}</span>}
          {repository.stars > 0 && (
            <span className="flex items-center gap-1">
              <Star aria-hidden className="size-3" />
              <span className="tabular-nums">{repository.stars}</span>
            </span>
          )}
          {repository.forks > 0 && (
            <span className="flex items-center gap-1">
              <GitFork aria-hidden className="size-3" />
              <span className="tabular-nums">{repository.forks}</span>
            </span>
          )}
        </div>
      </a>
    </li>
  );
}

export function GithubActivity({
  state,
  profile,
  contributions,
  repositories = [],
}: {
  state: GithubActivityState;
  profile: GithubProfile | null;
  contributions: GithubContributions | null;
  repositories?: GithubRepository[];
}) {
  return (
    <div className="rounded-lg border border-line-subtle bg-surface-raised p-4">
      {/* Header */}
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {state === "ready" && profile ? (
            <Image
              src={profile.avatarUrl}
              alt=""
              width={20}
              height={20}
              className="size-5 shrink-0 rounded-full border border-line-subtle"
            />
          ) : (
            <SiGithub aria-hidden className="size-3.5 shrink-0 text-content-muted" />
          )}

          {state === "loading" ? (
            <Skeleton className="h-3 w-28" />
          ) : profile ? (
            <a
              href={profile.htmlUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="truncate font-mono text-xs text-content-secondary transition-colors hover:text-content-primary"
            >
              @{profile.login}
            </a>
          ) : (
            <span className="font-mono text-xs text-content-faint">GitHub</span>
          )}
        </div>

        {state === "loading" ? (
          <Skeleton className="h-3 w-20" />
        ) : profile ? (
          <dl className="flex shrink-0 items-center gap-3 font-mono text-[0.6875rem] text-content-muted">
            <div className="flex items-center gap-1">
              <dt className="sr-only">Public repositories</dt>
              <GitFork aria-hidden className="size-3 text-content-faint" />
              <dd className="tabular-nums">{profile.publicRepos}</dd>
            </div>
            <div className="flex items-center gap-1">
              <dt className="sr-only">Stars</dt>
              <Star aria-hidden className="size-3 text-content-faint" />
              <dd className="tabular-nums">{profile.totalStars}</dd>
            </div>
          </dl>
        ) : null}
      </div>

      {state === "loading" && <Skeleton className="h-[75px] w-full" />}

      {state === "ready" && (
        <>
          {contributions ? (
            <>
              <ContributionGrid contributions={contributions} />
              <p className="mt-2.5 font-mono text-[0.6875rem] text-content-muted">
                <span className="tabular-nums text-content-secondary">
                  {contributions.totalContributions.toLocaleString()}
                </span>{" "}
                contributions in the last year
              </p>
            </>
          ) : (
            <>
              <EmptyGrid />
              {/* The calendar is GraphQL-only and needs a different token
                  scope to the REST calls, so it can fail on its own while
                  the rest of the section works. */}
              <Notice>
                The contribution calendar is unavailable. It needs a classic token with read:user.
              </Notice>
            </>
          )}

          {repositories.length > 0 && (
            <div className="mt-4 border-t border-line-subtle pt-3">
              <p className="label-mono mb-1.5 text-content-faint">Repositories</p>
              <ul className="-mx-2 flex flex-col">
                {repositories.map((repository) => (
                  <RepositoryRow key={repository.id} repository={repository} />
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      {state === "not-configured" && (
        <>
          <EmptyGrid />
          <Notice>
            GitHub is not connected. Add GITHUB_USERNAME and GITHUB_TOKEN to backend/.env — the
            token stays on the server and is never sent to the browser.
          </Notice>
        </>
      )}

      {state === "unavailable" && (
        <>
          <EmptyGrid />
          <Notice>GitHub activity is temporarily unavailable. It will reappear on its own.</Notice>
        </>
      )}
    </div>
  );
}
