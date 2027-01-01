import { logger } from "@/config/logger";
import { disconnectDatabase, prisma } from "@/lib/prisma";

/**
 * Fill in documentation for the seeded components.
 *
 * Separate from the main seed because it only applies to rows that already
 * exist, and it must never overwrite documentation Harsh has since edited —
 * each field is written only when it is still empty.
 *
 * `previewConfig` is declarative data describing props. It never contains an
 * expression or a handler; the frontend validates it again before use.
 */

interface Doc {
  slug: string;
  usageExample: string;
  previewConfig: unknown;
}

const DOCS: Doc[] = [
  {
    slug: "button",
    usageExample: `import { Button } from "@/components/ui/button";

export function Example() {
  return (
    <div className="flex gap-2">
      <Button variant="primary">Save</Button>
      <Button variant="secondary">Cancel</Button>
      <Button variant="danger" size="sm">Delete</Button>
    </div>
  );
}`,
    previewConfig: {
      controls: [
        {
          type: "select",
          name: "variant",
          options: ["primary", "secondary", "ghost", "danger"],
          default: "primary",
        },
        { type: "select", name: "size", options: ["sm", "md", "lg"], default: "md" },
        { type: "text", name: "children", label: "label", default: "Click me" },
        { type: "boolean", name: "disabled", default: false },
      ],
    },
  },
  {
    slug: "card",
    usageExample: `import { Card, CardHeader, CardBody, CardFooter } from "@/components/ui/card";

export function Example() {
  return (
    <Card interactive>
      <CardHeader title="Deploy" description="Ship the current branch." />
      <CardBody>Builds run on every push to main.</CardBody>
      <CardFooter>Last deployed 2 hours ago</CardFooter>
    </Card>
  );
}`,
    previewConfig: {
      controls: [{ type: "boolean", name: "interactive", default: true }],
      props: { children: "A hairline-bordered surface." },
    },
  },
  {
    slug: "input",
    usageExample: `import { Input } from "@/components/ui/input";

export function Example() {
  return (
    <Input
      label="Email"
      type="email"
      placeholder="you@example.com"
      hint="We never share this."
    />
  );
}`,
    previewConfig: {
      controls: [
        { type: "text", name: "label", default: "Email" },
        { type: "text", name: "placeholder", default: "you@example.com" },
        { type: "text", name: "hint", default: "We never share this." },
        { type: "text", name: "error", default: "" },
        { type: "boolean", name: "disabled", default: false },
      ],
    },
  },
  {
    slug: "modal",
    usageExample: `import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";

export function Example() {
  return (
    <Modal
      trigger={<Button variant="secondary">Open dialog</Button>}
      title="Delete project"
      description="This cannot be undone."
      footer={<Button variant="danger" size="sm">Delete</Button>}
    />
  );
}`,
    previewConfig: {
      controls: [
        { type: "text", name: "title", default: "Delete project" },
        { type: "text", name: "description", default: "This cannot be undone." },
      ],
    },
  },
  {
    slug: "tabs",
    usageExample: `import { Tabs } from "@/components/ui/tabs";

export function Example() {
  return (
    <Tabs
      items={[
        { value: "preview", label: "Preview", content: <Preview /> },
        { value: "code", label: "Code", content: <Code /> },
      ]}
    />
  );
}`,
    previewConfig: {
      controls: [
        {
          type: "select",
          name: "defaultValue",
          options: ["preview", "code", "docs"],
          default: "preview",
        },
      ],
    },
  },
  {
    slug: "table",
    usageExample: `import { Table } from "@/components/ui/table";

export function Example() {
  return (
    <Table
      columns={[
        { key: "file", header: "File" },
        { key: "size", header: "Size", align: "right" },
      ]}
      rows={[
        { file: "api.ts", size: 4200 },
        { file: "utils.ts", size: 1100 },
      ]}
      getRowId={(row) => row.file}
    />
  );
}`,
    previewConfig: {
      controls: [{ type: "text", name: "empty", label: "empty message", default: "No rows" }],
    },
  },
];

async function main(): Promise<void> {
  let updated = 0;

  for (const doc of DOCS) {
    const existing = await prisma.component.findUnique({ where: { slug: doc.slug } });
    if (!existing) {
      logger.warn({ slug: doc.slug }, "No component row; skipping");
      continue;
    }

    // Only fill gaps. Anything already written is left exactly as it is.
    const data: Record<string, unknown> = {};
    if (!existing.usageExample) data.usageExample = doc.usageExample;
    if (existing.previewConfig === null) data.previewConfig = doc.previewConfig;

    if (Object.keys(data).length === 0) continue;

    await prisma.component.update({ where: { id: existing.id }, data });
    updated++;
  }

  logger.info({ updated, total: DOCS.length }, "Component documentation seeded");
}

main()
  .catch((error: unknown) => {
    logger.error(
      { err: error instanceof Error ? { message: error.message, stack: error.stack } : error },
      "Failed to seed component documentation",
    );
    process.exitCode = 1;
  })
  .finally(() => void disconnectDatabase());
