"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import Image from "next/image";

import { SiGithub } from "@icons-pack/react-simple-icons";

import { sequenceVariants } from "@/components/motion/sequence";
import { PlaceholderText } from "@/components/ui/placeholder-text";
import type { Project } from "@/types/content";

/**
 * Project card.
 *
 * Compact by construction: a 16:9 cover that scales slightly on hover, the
 * name, a short description and the tech chips. Missing covers fall back to
 * the same dotted-texture monogram used by the profile avatar, so an
 * unfinished project still looks designed rather than broken.
 *
 * The three text blocks are `motion` elements rather than plain tags so they
 * can be staggered in place, without wrapper `div`s that would change the body
 * grid and move `mt-auto` off the chip list. With `animated` off they get no
 * variants at all, which renders them exactly as the plain tags did — the
 * reveal is opt-in per usage, not a property of the card.
 */
export function ProjectCard({
  project,
  /** Join the parent's `sequence` reveal. Off outside the featured grid. */
  animated = false,
}: {
  project: Project;
  animated?: boolean;
}) {
  const reduce = useReducedMotion();
  /**
   * No trigger here. The variant label arrives from the card wrapper in
   * `FeaturedProjects` through Framer Motion's context, so the intervening
   * plain `article` and `div` are transparent to propagation and these three
   * elements stagger as that card's variant children.
   */
  const item = animated ? sequenceVariants(reduce).item : undefined;

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-lg border border-line-subtle bg-surface-raised transition-[border-color,transform] duration-250 ease-out-quint hover:-translate-y-0.5 hover:border-line-strong">
      {/* Cover */}
      <div className="relative aspect-16/9 overflow-hidden border-b border-line-subtle bg-surface-inset">
        {project.coverImageUrl ? (
          <Image
            src={project.coverImageUrl}
            alt=""
            fill
            sizes="(max-width: 640px) 100vw, 320px"
            className="object-cover transition-transform duration-500 ease-out-quint group-hover:scale-105"
          />
        ) : (
          <div
            className="absolute inset-0"
            title="Cover image not set — upload one from the admin dashboard"
          >
            <span aria-hidden className="dotted-grid absolute inset-0 opacity-50" />
            <span
              aria-hidden
              className="absolute inset-0 flex items-center justify-center font-mono text-2xl font-medium text-content-faint transition-transform duration-500 ease-out-quint group-hover:scale-105"
            >
              {project.name.charAt(0)}
            </span>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col gap-2 p-3.5">
        {/* Heading. Animated as a row with its own links rather than as a bare
            `h3`, so the repository and demo affordances do not sit visible
            beside a name that has not arrived yet. */}
        <motion.div variants={item} className="flex items-start justify-between gap-2">
          {/* Not a link: per-project detail pages arrive in Phase 5, and
              linking to a route that does not exist yet is worse than not
              linking at all. The repository and demo links below are real. */}
          <h3 className="text-sm font-medium text-content-primary">{project.name}</h3>

          <div className="relative z-10 flex shrink-0 items-center gap-0.5">
            {project.githubUrl && (
              <a
                href={project.githubUrl}
                target="_blank"
                rel="noreferrer noopener"
                aria-label={`${project.name} source on GitHub`}
                className="flex size-6 items-center justify-center rounded text-content-muted transition-colors hover:bg-surface-overlay hover:text-content-primary"
              >
                <SiGithub className="size-3.5" />
              </a>
            )}
            {project.liveUrl && (
              <a
                href={project.liveUrl}
                target="_blank"
                rel="noreferrer noopener"
                aria-label={`${project.name} live demo`}
                className="flex size-6 items-center justify-center rounded text-content-muted transition-colors hover:bg-surface-overlay hover:text-content-primary"
              >
                <ArrowUpRight className="size-3.5" />
              </a>
            )}
          </div>
        </motion.div>

        <motion.p variants={item} className="text-xs leading-relaxed text-content-muted">
          <PlaceholderText value={project.description} />
        </motion.p>

        {project.techStack.length > 0 && (
          <motion.ul variants={item} className="mt-auto flex flex-wrap gap-1 pt-1">
            {project.techStack.map((tech) => (
              <li
                key={tech}
                className="label-mono rounded border border-line-subtle px-1.5 py-1 text-content-faint"
              >
                {tech}
              </li>
            ))}
          </motion.ul>
        )}
      </div>
    </article>
  );
}
