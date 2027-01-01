/**
 * Shapes of the GitHub API responses we consume.
 *
 * Only the fields actually read are declared, and anything the API does not
 * guarantee is optional — a repository can have no description, no language
 * and no homepage, and assuming otherwise is how this section would break on
 * a perfectly ordinary account.
 */

export interface GithubRestUser {
  login: string;
  name?: string | null;
  bio?: string | null;
  avatar_url: string;
  html_url: string;
  public_repos?: number;
  followers?: number;
  following?: number;
  location?: string | null;
  company?: string | null;
  blog?: string | null;
}

export interface GithubRestRepo {
  id: number;
  name: string;
  full_name: string;
  description?: string | null;
  html_url: string;
  homepage?: string | null;
  language?: string | null;
  stargazers_count?: number;
  forks_count?: number;
  /** Excluded from the public list — a fork is not work Harsh authored. */
  fork?: boolean;
  archived?: boolean;
  private?: boolean;
  topics?: string[];
  pushed_at?: string | null;
  updated_at?: string | null;
}

/** GraphQL contribution calendar. */
export type GithubContributionLevel =
  "NONE" | "FIRST_QUARTILE" | "SECOND_QUARTILE" | "THIRD_QUARTILE" | "FOURTH_QUARTILE";

export interface GithubGraphQlContributionDay {
  date: string;
  contributionCount: number;
  contributionLevel: GithubContributionLevel;
}

export interface GithubGraphQlResponse {
  data?: {
    user?: {
      contributionsCollection?: {
        contributionCalendar?: {
          totalContributions: number;
          weeks: Array<{ contributionDays: GithubGraphQlContributionDay[] }>;
        };
      };
    } | null;
  };
  errors?: Array<{ message: string; type?: string }>;
}
