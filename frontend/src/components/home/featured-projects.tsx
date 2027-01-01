"use client";

import { motion, useReducedMotion } from "framer-motion";

import { ProjectCard } from "@/components/home/project-card";
import { sequenceVariants } from "@/components/motion/sequence";
import type { Project } from "@/types/content";

/**
 * Featured projects.
 *
 * The one section on the site that uses the staged `sequence` reveal instead
 * of the JS-free `Reveal`: cards arrive one by one, and each card's text
 * arrives behind its own card. Only this grid carries the trigger — the card
 * and text variants inherit the active label through Framer Motion's context,
 * so `ProjectCard` needs no observer of its own.
 */
export function FeaturedProjects({ projects }: { projects: Project[] }) {
  const reduce = useReducedMotion();
  const variants = sequenceVariants(reduce);

  if (projects.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-line-default px-4 py-6 text-center font-mono text-xs text-content-muted">
        No featured projects yet.
      </p>
    );
  }

  return (
    // Three across on desktop: with the three featured projects this fills the
    // row exactly, where a two-column grid would strand the third on a line of
    // its own. Cards are compact enough that the covers stay legible.
    <motion.div
      className="grid gap-3 sm:grid-cols-3"
      variants={variants.group}
      initial="hidden"
      whileInView="visible"
      // `once` is the whole point: the sequence is a first-arrival moment, not
      // something to replay every time the section scrolls back into view.
      // `amount: 0.2` starts it as the grid enters rather than once it is
      // centred, which on mobile — where the grid is a tall single column —
      // would otherwise fire well after the first card is already readable.
      viewport={{ once: true, amount: 0.2 }}
    >
      {projects.map((project) => (
        <motion.div key={project.id} variants={variants.card} className="h-full">
          <ProjectCard project={project} animated />
        </motion.div>
      ))}
    </motion.div>
  );
}
