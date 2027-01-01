import type {
  GithubContributionLevel,
  GithubGraphQlResponse,
  GithubRestRepo,
  GithubRestUser,
} from "@/api/integrations/github/github.types";

/**
 * GitHub's wire format to the DTOs the frontend renders.
 *
 * Keep in step with `GithubProfile` / `GithubContributions` in
 * `frontend/src/types/content.ts`.
 */

export interface GithubProfileDto {
  login: string;
  name: string | null;
  bio: string | null;
  avatarUrl: string;
  htmlUrl: string;
  publicRepos: number;
  followers: number;
  /** Summed across the public repositories, which REST does not provide. */
  totalStars: number;
}

export interface GithubRepositoryDto {
  id: number;
  name: string;
  description: string | null;
  htmlUrl: string;
  homepage: string | null;
  language: string | null;
  stars: number;
  forks: number;
  topics: string[];
  pushedAt: string | null;
}

export interface ContributionDayDto {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface GithubContributionsDto {
  totalContributions: number;
  weeks: Array<{ days: ContributionDayDto[] }>;
}

/** GitHub's own quartile buckets, which already match the graph's five tones. */
const LEVELS: Record<GithubContributionLevel, 0 | 1 | 2 | 3 | 4> = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

export function toProfileDto(
  user: GithubRestUser,
  repositories: GithubRepositoryDto[],
): GithubProfileDto {
  return {
    login: user.login,
    name: user.name ?? null,
    bio: user.bio ?? null,
    avatarUrl: user.avatar_url,
    htmlUrl: user.html_url,
    publicRepos: user.public_repos ?? repositories.length,
    followers: user.followers ?? 0,
    // Computed here rather than fetched: there is no endpoint for it, and the
    // repository list is already loaded.
    totalStars: repositories.reduce((total, repo) => total + repo.stars, 0),
  };
}

/**
 * Public, original repositories only.
 *
 * Forks and archived repositories are dropped: a portfolio is meant to show
 * what Harsh built and still maintains, and a list padded with forks of other
 * people's work says the opposite.
 */
export function toRepositoryDtos(repos: GithubRestRepo[]): GithubRepositoryDto[] {
  return repos
    .filter((repo) => !repo.fork && !repo.archived && !repo.private)
    .map((repo) => ({
      id: repo.id,
      name: repo.name,
      description: repo.description ?? null,
      htmlUrl: repo.html_url,
      homepage: repo.homepage && repo.homepage.length > 0 ? repo.homepage : null,
      language: repo.language ?? null,
      stars: repo.stargazers_count ?? 0,
      forks: repo.forks_count ?? 0,
      topics: repo.topics ?? [],
      pushedAt: repo.pushed_at ?? null,
    }))
    .sort((a, b) => {
      // Stars first, then recency — a starred repository is the better
      // signal, but among unstarred ones the recently touched are.
      if (b.stars !== a.stars) return b.stars - a.stars;
      return (b.pushedAt ?? "").localeCompare(a.pushedAt ?? "");
    });
}

/** Returns null when the response carries no calendar. */
export function toContributionsDto(response: GithubGraphQlResponse): GithubContributionsDto | null {
  const calendar = response.data?.user?.contributionsCollection?.contributionCalendar;
  if (!calendar) return null;

  return {
    totalContributions: calendar.totalContributions,
    weeks: calendar.weeks.map((week) => ({
      days: week.contributionDays.map((day) => ({
        date: day.date,
        count: day.contributionCount,
        level: LEVELS[day.contributionLevel] ?? 0,
      })),
    })),
  };
}
