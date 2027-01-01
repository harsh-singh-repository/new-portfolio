import { logger } from "@/config/logger";
import { disconnectDatabase, prisma } from "@/lib/prisma";

/**
 * Add the Layout and Animations components.
 *
 * These two categories were in the original specification but shipped with no
 * implementations, so the public filter listed six categories out of the nine
 * the schema defines.
 *
 * Idempotent: an entry whose `registryRef` already exists is skipped, so this
 * never overwrites documentation edited from the dashboard.
 */

const COMPONENTS = [
  {
    slug: "stack",
    name: "Stack",
    description: "Row or column layout with a consistent gap and no stray child margins.",
    category: "LAYOUT" as const,
    registryRef: "layouts/stack",
    dependencies: ["clsx", "tailwind-merge"],
    position: 0,
    usageExample: `import { Stack } from "@/components/ui/stack";

export function Example() {
  return (
    <Stack direction="row" gap="md" align="center" responsive>
      <Avatar />
      <Stack gap="xs">
        <strong>Harsh Kumar Singh</strong>
        <span>Full-Stack Developer</span>
      </Stack>
    </Stack>
  );
}`,
    previewConfig: {
      controls: [
        { type: "select", name: "direction", options: ["column", "row"], default: "column" },
        {
          type: "select",
          name: "gap",
          options: ["none", "xs", "sm", "md", "lg", "xl"],
          default: "md",
        },
        {
          type: "select",
          name: "align",
          options: ["stretch", "start", "center", "end", "baseline"],
          default: "stretch",
        },
        {
          type: "select",
          name: "justify",
          options: ["start", "center", "end", "between"],
          default: "start",
        },
        { type: "boolean", name: "wrap", default: false },
        { type: "boolean", name: "responsive", default: false },
      ],
    },
  },
  {
    slug: "auto-grid",
    name: "AutoGrid",
    description: "Responsive grid that picks its own column count, with no breakpoints.",
    category: "LAYOUT" as const,
    registryRef: "layouts/grid",
    dependencies: ["clsx", "tailwind-merge"],
    position: 1,
    usageExample: `import { AutoGrid } from "@/components/ui/auto-grid";

export function Example() {
  return (
    <AutoGrid minItemWidth="16rem" gap="md">
      {projects.map((project) => (
        <ProjectCard key={project.id} project={project} />
      ))}
    </AutoGrid>
  );
}`,
    previewConfig: {
      controls: [
        {
          type: "select",
          name: "minItemWidth",
          label: "min item width",
          options: ["6rem", "8rem", "12rem", "16rem", "24rem"],
          default: "8rem",
        },
        { type: "select", name: "gap", options: ["none", "sm", "md", "lg", "xl"], default: "md" },
      ],
    },
  },
  {
    slug: "reveal",
    name: "Reveal",
    description: "Scroll-triggered fade-in with no JavaScript, and no hidden content without it.",
    category: "ANIMATIONS" as const,
    registryRef: "animations/reveal",
    dependencies: ["clsx", "tailwind-merge"],
    position: 0,
    usageExample: `import { Reveal } from "@/components/ui/reveal";

export function Example() {
  return (
    <>
      {posts.map((post, index) => (
        // Stagger siblings by shifting the animation range.
        <Reveal key={post.id} delay={index * 5}>
          <PostCard post={post} />
        </Reveal>
      ))}
    </>
  );
}`,
    previewConfig: {
      controls: [{ type: "text", name: "delay", label: "stagger (%)", default: "0" }],
    },
  },
];

async function main(): Promise<void> {
  let created = 0;

  for (const component of COMPONENTS) {
    const existing = await prisma.component.findUnique({
      where: { registryRef: component.registryRef },
    });

    if (existing) {
      logger.info({ ref: component.registryRef }, "Already registered - left unchanged");
      continue;
    }

    await prisma.component.create({
      data: {
        slug: component.slug,
        name: component.name,
        description: component.description,
        category: component.category,
        registryRef: component.registryRef,
        dependencies: [...component.dependencies],
        usageExample: component.usageExample,
        previewConfig: component.previewConfig,
        status: "PUBLISHED",
        featured: false,
        position: component.position,
      },
    });
    created++;
  }

  logger.info({ created, total: COMPONENTS.length }, "Layout and animation components ready");
}

main()
  .catch((error: unknown) => {
    logger.error(
      { err: error instanceof Error ? { message: error.message, stack: error.stack } : error },
      "Seed failed",
    );
    process.exitCode = 1;
  })
  .finally(() => void disconnectDatabase());
