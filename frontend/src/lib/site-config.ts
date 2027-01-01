import { env } from "@/lib/env";

/**
 * Static site identity.
 *
 * Everything here is build-time constant and safe to render on the server.
 * Anything that Harsh edits from the admin dashboard — bio, availability,
 * location, email, social URLs, resume link — lives in the database and is
 * fetched through the API, not defined here.
 */
export const siteConfig = {
  name: "Harsh Kumar Singh",
  role: "Full-Stack Developer & Designer",
  intro:
    "I build clean, scalable web applications, developer tools, and digital experiences that solve real-world problems.",
  url: env.NEXT_PUBLIC_SITE_URL,
  locale: "en_IN",
} as const;

export const navItems = [
  { label: "Home", href: "/" },
  { label: "Projects", href: "/projects" },
  { label: "Components", href: "/components" },
  { label: "Blog", href: "/blog" },
  { label: "Resume", href: "/resume" },
] as const;

export type NavItem = (typeof navItems)[number];
