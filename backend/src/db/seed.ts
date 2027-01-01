import bcrypt from "bcryptjs";

import { env } from "@/config/env";
import { logger } from "@/config/logger";
import { disconnectDatabase, prisma } from "@/lib/prisma";

/**
 * Database seed.
 *
 * Idempotent: every step either creates a missing row or leaves an existing
 * one untouched. It never overwrites edits made from the dashboard, so it is
 * safe to re-run after a migration.
 *
 * IMPORTANT: nothing here invents biography. Where Harsh has not supplied a
 * value the field is left empty, and the public site renders a visible
 * placeholder for it rather than plausible filler.
 */

async function seedAdmin(): Promise<void> {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    logger.warn(
      "ADMIN_EMAIL / ADMIN_PASSWORD are not set - skipping admin seed. " +
        "Set both in backend/.env and re-run `npm run db:seed` to create the dashboard login.",
    );
    return;
  }

  const existing = await prisma.admin.findUnique({ where: { email: env.ADMIN_EMAIL } });
  if (existing) {
    logger.info({ email: existing.email }, "Admin already exists - left unchanged");
    return;
  }

  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 12);
  const admin = await prisma.admin.create({
    data: {
      email: env.ADMIN_EMAIL,
      passwordHash,
      name: env.ADMIN_NAME ?? "Admin",
      role: "OWNER",
    },
  });

  logger.info({ email: admin.email, role: admin.role }, "Created initial admin account");
}

async function seedProfile(): Promise<void> {
  const existing = await prisma.profile.findFirst();
  if (existing) {
    logger.info("Profile already exists - left unchanged");
    return;
  }

  await prisma.profile.create({
    data: {
      name: "Harsh Kumar Singh",
      role: "Full-Stack Developer & Designer",
      intro:
        "I build clean, scalable web applications, developer tools, and digital experiences that solve real-world problems.",
      // Empty rather than a TODO sentence: empty is the canonical "not
      // supplied" state, the dashboard can round-trip it, and the public site
      // renders a visible placeholder for it. A sentinel string here was
      // worse than useless — it failed the profile form's own email
      // validation, which blocked every save.
      bio: "",
      location: "",
      email: "",
      availability: "AVAILABLE",
      availabilityLabel: "Available for work",
      avatarUrl: null,
      resumeUrl: null,
      bookingUrl: null,
    },
  });

  logger.info("Created profile");
}

async function seedSocialLinks(): Promise<void> {
  const links = [
    { platform: "GITHUB", label: "GitHub", position: 0 },
    { platform: "LINKEDIN", label: "LinkedIn", position: 1 },
    { platform: "X", label: "X", position: 2 },
    { platform: "INSTAGRAM", label: "Instagram", position: 3 },
    { platform: "YOUTUBE", label: "YouTube", position: 4 },
  ] as const;

  let created = 0;
  for (const link of links) {
    const existing = await prisma.socialLink.findUnique({ where: { platform: link.platform } });
    if (existing) continue;

    // URLs are intentionally left null: they are Harsh's to supply, and an
    // invented profile URL would be worse than an obviously empty one.
    await prisma.socialLink.create({ data: { ...link, url: null } });
    created++;
  }

  logger.info({ total: links.length, created }, "Social links ready");
}

async function seedProjects(): Promise<void> {
  // Names supplied by Harsh. Descriptions and URLs are his to fill in.
  const projects = [
    { slug: "ezeefunds", name: "Ezeefunds", position: 0 },
    { slug: "docwise", name: "Docwise", position: 1 },
    { slug: "buildlog", name: "BuildLog", position: 2 },
  ];

  let created = 0;
  for (const project of projects) {
    const existing = await prisma.project.findUnique({ where: { slug: project.slug } });
    if (existing) continue;

    await prisma.project.create({
      data: {
        ...project,
        description: `TODO - add a one or two line description of ${project.name}.`,
        longDescription: null,
        coverImageUrl: null,
        techStack: [],
        githubUrl: null,
        liveUrl: null,
        featured: true,
        // Published so the homepage renders them; the TODO text makes their
        // unfinished state obvious on the page itself.
        status: "PUBLISHED",
        publishedAt: new Date(),
      },
    });
    created++;
  }

  logger.info({ total: projects.length, created }, "Projects ready");
}

async function seedComponents(): Promise<void> {
  // `registryRef` must match a key in the frontend registry allowlist.
  const components = [
    {
      slug: "button",
      name: "Button",
      description: "Variants, sizes and a pressed state that actually feels pressed.",
      category: "BUTTONS",
      registryRef: "buttons/button",
      dependencies: ["class-variance-authority", "@radix-ui/react-slot"],
      position: 0,
    },
    {
      slug: "card",
      name: "Card",
      description: "Hairline-bordered surface with optional header and footer slots.",
      category: "CARDS",
      registryRef: "cards/card",
      dependencies: [],
      position: 0,
    },
    {
      slug: "input",
      name: "Input",
      description: "Labelled text field with inline validation and focus ring.",
      category: "INPUTS",
      registryRef: "inputs/input",
      dependencies: [],
      position: 0,
    },
    {
      slug: "modal",
      name: "Modal",
      description: "Accessible dialog with focus trap and scroll lock.",
      category: "DIALOGS",
      registryRef: "dialogs/modal",
      dependencies: ["@radix-ui/react-dialog"],
      position: 0,
    },
    {
      slug: "tabs",
      name: "Tabs",
      description: "Animated indicator that slides between the active tab.",
      category: "NAVIGATION",
      registryRef: "navigation/tabs",
      dependencies: ["framer-motion"],
      position: 0,
    },
    {
      slug: "table",
      name: "Table",
      description: "Dense data table with sortable headers and zebra rows.",
      category: "TABLES",
      registryRef: "tables/table",
      dependencies: [],
      position: 0,
    },
  ] as const;

  let created = 0;
  for (const component of components) {
    const existing = await prisma.component.findUnique({ where: { slug: component.slug } });
    if (existing) continue;

    await prisma.component.create({
      data: {
        ...component,
        dependencies: [...component.dependencies],
        installCommand: null,
        usageExample: null,
        previewConfig: undefined,
        status: "PUBLISHED",
        featured: true,
      },
    });
    created++;
  }

  logger.info({ total: components.length, created }, "Components ready");
}

async function seedIntegrations(): Promise<void> {
  for (const provider of ["GITHUB", "SPOTIFY"] as const) {
    await prisma.integration.upsert({
      where: { provider },
      // Status is left at NOT_CONFIGURED; the integration services update it
      // once credentials are present and a call succeeds.
      create: { provider },
      update: {},
    });
  }

  logger.info("Integration rows ready");
}

async function main(): Promise<void> {
  await seedAdmin();
  await seedProfile();
  await seedSocialLinks();
  await seedProjects();
  await seedComponents();
  await seedIntegrations();
  logger.info("Seed complete");
}

main()
  .catch((error: unknown) => {
    logger.error(
      { err: error instanceof Error ? { message: error.message, stack: error.stack } : error },
      "Seed failed",
    );
    process.exitCode = 1;
  })
  .finally(() => {
    void disconnectDatabase();
  });
