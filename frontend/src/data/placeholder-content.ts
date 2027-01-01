/**
 * ============================================================================
 * EDITABLE PLACEHOLDERS — replaced by live API data in Phase 5.
 * ============================================================================
 *
 * Nothing in this file is invented biography. Where real information has not
 * been supplied (project descriptions, repository URLs, live demo links,
 * booking link, resume file), the value is either `null` or an explicitly
 * marked `TODO` string that renders as a visible placeholder in the UI rather
 * than as plausible-looking fiction.
 *
 * Edit these directly for now. From Phase 5 onward they become the fallback
 * used only when the API is unreachable, and the real values are managed from
 * the admin dashboard.
 */

import type {
  BlogPostSummary,
  ComponentSummary,
  Profile,
  Project,
  SocialLink,
} from "@/types/content";

/** Marker for values Harsh still needs to supply. Rendered as muted text. */
export const TODO = "TODO" as const;

export function isTodo(value: string | null | undefined): boolean {
  return typeof value === "string" && value.startsWith(TODO);
}

export const placeholderProfile: Profile = {
  name: "Harsh Kumar Singh",
  role: "Full-Stack Developer & Designer",
  intro:
    "I build clean, scalable web applications, developer tools, and digital experiences that solve real-world problems.",
  bio: `${TODO} — add a two or three sentence personal bio from the admin dashboard.`,
  location: `${TODO} — add your location`,
  email: `${TODO} — add your email`,
  availability: "AVAILABLE",
  availabilityLabel: "Available for work",
  avatarUrl: null,
  resumeUrl: null,
  bookingUrl: null,
};

export const placeholderSocialLinks: SocialLink[] = [
  { platform: "GITHUB", label: "GitHub", url: null },
  { platform: "LINKEDIN", label: "LinkedIn", url: null },
  { platform: "X", label: "X", url: null },
  { platform: "INSTAGRAM", label: "Instagram", url: null },
  { platform: "YOUTUBE", label: "YouTube", url: null },
];

/**
 * Technologies Harsh works with. Order is deliberate: language and framework
 * first, then runtime, then data, then tooling.
 */
export const techStack = [
  { key: "nextdotjs", name: "Next.js" },
  { key: "react", name: "React" },
  { key: "typescript", name: "TypeScript" },
  { key: "javascript", name: "JavaScript" },
  { key: "nodedotjs", name: "Node.js" },
  { key: "express", name: "Express" },
  { key: "postgresql", name: "PostgreSQL" },
  { key: "mongodb", name: "MongoDB" },
  { key: "prisma", name: "Prisma" },
  { key: "docker", name: "Docker" },
  { key: "tailwindcss", name: "Tailwind CSS" },
  { key: "git", name: "Git" },
] as const;

export type TechKey = (typeof techStack)[number]["key"];

/**
 * Featured projects. Names are the three Harsh supplied; descriptions, cover
 * images and URLs are placeholders until he fills them in.
 */
export const placeholderProjects: Project[] = [
  {
    id: "placeholder-ezeefunds",
    slug: "ezeefunds",
    name: "Ezeefunds",
    description: `${TODO} — add a one or two line description of Ezeefunds.`,
    coverImageUrl: null,
    techStack: [],
    githubUrl: null,
    liveUrl: null,
    featured: true,
    position: 0,
    publishedAt: null,
  },
  {
    id: "placeholder-docwise",
    slug: "docwise",
    name: "Docwise",
    description: `${TODO} — add a one or two line description of Docwise.`,
    coverImageUrl: null,
    techStack: [],
    githubUrl: null,
    liveUrl: null,
    featured: true,
    position: 1,
    publishedAt: null,
  },
  {
    id: "placeholder-buildlog",
    slug: "buildlog",
    name: "BuildLog",
    description: `${TODO} — add a one or two line description of BuildLog.`,
    coverImageUrl: null,
    techStack: [],
    githubUrl: null,
    liveUrl: null,
    featured: true,
    position: 2,
    publishedAt: null,
  },
];

/**
 * Component library entries surfaced on the homepage.
 *
 * `registryRef` points at a real implementation under `src/registry/`. Phase 7
 * builds the full registry, resolver and documentation pages; the previews
 * rendered on the homepage in Phase 2 are self-contained demos.
 */
export const placeholderComponents: ComponentSummary[] = [
  {
    id: "placeholder-button",
    slug: "button",
    name: "Button",
    description: "Variants, sizes and a pressed state that actually feels pressed.",
    category: "BUTTONS",
    registryRef: "buttons/button",
    dependencies: ["class-variance-authority"],
    featured: true,
    position: 0,
  },
  {
    id: "placeholder-card",
    slug: "card",
    name: "Card",
    description: "Hairline-bordered surface with optional header and footer slots.",
    category: "CARDS",
    registryRef: "cards/card",
    dependencies: [],
    featured: true,
    position: 0,
  },
  {
    id: "placeholder-input",
    slug: "input",
    name: "Input",
    description: "Labelled text field with inline validation and focus ring.",
    category: "INPUTS",
    registryRef: "inputs/input",
    dependencies: [],
    featured: true,
    position: 0,
  },
  {
    id: "placeholder-modal",
    slug: "modal",
    name: "Modal",
    description: "Accessible dialog with focus trap and scroll lock.",
    category: "DIALOGS",
    registryRef: "dialogs/modal",
    dependencies: ["@radix-ui/react-dialog"],
    featured: true,
    position: 0,
  },
  {
    id: "placeholder-tabs",
    slug: "tabs",
    name: "Tabs",
    description: "Animated indicator that slides between the active tab.",
    category: "NAVIGATION",
    registryRef: "navigation/tabs",
    dependencies: ["framer-motion"],
    featured: true,
    position: 0,
  },
  {
    id: "placeholder-table",
    slug: "table",
    name: "Table",
    description: "Dense data table with sortable headers and zebra rows.",
    category: "TABLES",
    registryRef: "tables/table",
    dependencies: [],
    featured: true,
    position: 0,
  },
];

/** No blog posts exist yet — the list renders its empty state until Phase 6. */
export const placeholderBlogPosts: BlogPostSummary[] = [];
