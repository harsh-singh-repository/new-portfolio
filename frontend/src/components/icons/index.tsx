import {
  SiDocker,
  SiExpress,
  SiGit,
  SiGithub,
  SiInstagram,
  SiJavascript,
  SiMongodb,
  SiNextdotjs,
  SiNodedotjs,
  SiPostgresql,
  SiPrisma,
  SiReact,
  SiSpotify,
  SiTailwindcss,
  SiTypescript,
  SiX,
  SiYoutube,
} from "@icons-pack/react-simple-icons";
import { Mail } from "lucide-react";
import type { ComponentType, SVGProps } from "react";

import type { SocialPlatform } from "@/types/content";
import type { TechKey } from "@/data/placeholder-content";

type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;

/**
 * LinkedIn is not published by simple-icons, so this one glyph is inlined.
 * Everything else comes from the icon package.
 */
export function LinkedInIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden focusable="false" {...props}>
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    </svg>
  );
}

/**
 * Technology icons with their brand colours.
 *
 * The colour is only applied on hover — at rest every tile is monochrome, so
 * the stack reads as one row instead of a bag of logos.
 */
export const techIcons: Record<TechKey, { Icon: IconComponent; color: string }> = {
  nextdotjs: { Icon: SiNextdotjs, color: "#ededf0" },
  react: { Icon: SiReact, color: "#61dafb" },
  typescript: { Icon: SiTypescript, color: "#3178c6" },
  javascript: { Icon: SiJavascript, color: "#f7df1e" },
  nodedotjs: { Icon: SiNodedotjs, color: "#5fa04e" },
  express: { Icon: SiExpress, color: "#ededf0" },
  postgresql: { Icon: SiPostgresql, color: "#4169e1" },
  mongodb: { Icon: SiMongodb, color: "#47a248" },
  prisma: { Icon: SiPrisma, color: "#6366f1" },
  docker: { Icon: SiDocker, color: "#2496ed" },
  tailwindcss: { Icon: SiTailwindcss, color: "#06b6d4" },
  git: { Icon: SiGit, color: "#f05032" },
};

export const socialIcons: Record<SocialPlatform, IconComponent> = {
  GITHUB: SiGithub,
  LINKEDIN: LinkedInIcon,
  X: SiX,
  INSTAGRAM: SiInstagram,
  YOUTUBE: SiYoutube,
  EMAIL: Mail,
};

export { SiSpotify as SpotifyIcon };
