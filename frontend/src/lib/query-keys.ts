/**
 * Central query-key registry.
 *
 * Every hook derives its key from here so cache invalidation after admin
 * mutations can target a whole domain (`queryKeys.blogs.all`) or one record
 * (`queryKeys.blogs.detail(slug)`) without duplicating string literals across
 * the codebase.
 */

export interface ListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  category?: string;
  tag?: string;
  featured?: boolean;
  status?: string;
}

export const queryKeys = {
  profile: {
    all: ["profile"] as const,
    detail: () => [...queryKeys.profile.all, "detail"] as const,
  },

  socialLinks: {
    all: ["social-links"] as const,
    list: () => [...queryKeys.socialLinks.all, "list"] as const,
  },

  projects: {
    all: ["projects"] as const,
    list: (params?: ListParams) => [...queryKeys.projects.all, "list", params ?? {}] as const,
    detail: (slug: string) => [...queryKeys.projects.all, "detail", slug] as const,
  },

  blogs: {
    all: ["blogs"] as const,
    list: (params?: ListParams) => [...queryKeys.blogs.all, "list", params ?? {}] as const,
    detail: (slug: string) => [...queryKeys.blogs.all, "detail", slug] as const,
    tags: () => [...queryKeys.blogs.all, "tags"] as const,
  },

  components: {
    all: ["components"] as const,
    list: (params?: ListParams) => [...queryKeys.components.all, "list", params ?? {}] as const,
    detail: (slug: string) => [...queryKeys.components.all, "detail", slug] as const,
    categories: () => [...queryKeys.components.all, "categories"] as const,
  },

  github: {
    all: ["github"] as const,
    profile: () => [...queryKeys.github.all, "profile"] as const,
    repositories: () => [...queryKeys.github.all, "repositories"] as const,
    contributions: () => [...queryKeys.github.all, "contributions"] as const,
  },

  spotify: {
    all: ["spotify"] as const,
    nowPlaying: () => [...queryKeys.spotify.all, "now-playing"] as const,
    recentlyPlayed: () => [...queryKeys.spotify.all, "recently-played"] as const,
    player: () => [...queryKeys.spotify.all, "player"] as const,
  },

  auth: {
    all: ["auth"] as const,
    me: () => [...queryKeys.auth.all, "me"] as const,
  },

  admin: {
    all: ["admin"] as const,
    overview: () => [...queryKeys.admin.all, "overview"] as const,
    integrations: () => [...queryKeys.admin.all, "integrations"] as const,
  },
} as const;
