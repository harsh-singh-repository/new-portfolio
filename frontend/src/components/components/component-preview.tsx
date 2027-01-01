"use client";

import { Monitor, Moon, RotateCcw, Smartphone, Sun, Tablet } from "lucide-react";
import { useState, type ReactNode } from "react";

import { PreviewErrorBoundary } from "@/components/components/preview-error-boundary";
import { Button } from "@/components/ui/button";
import { Input as FieldInput, Label } from "@/components/ui/field";
import { Checkbox, Select } from "@/components/ui/textarea";
import { initialPreviewProps, type PreviewConfig, type PreviewControl } from "@/lib/preview-config";
import { resolveRegistryEntry } from "@/registry";
import { cn } from "@/lib/utils";

/**
 * Live component preview.
 *
 * Resolves the stored `registryRef` through the static allowlist. A ref that
 * is not in the map renders a notice rather than attempting anything with the
 * string — see `src/registry/index.ts`.
 */

const VIEWPORTS = {
  mobile: { label: "Mobile", width: 360, Icon: Smartphone },
  tablet: { label: "Tablet", width: 640, Icon: Tablet },
  full: { label: "Full", width: 0, Icon: Monitor },
} as const;

type ViewportKey = keyof typeof VIEWPORTS;

/**
 * Demo children for components whose main slot is not a controlled prop.
 *
 * Keyed by registry ref and defined here in code, never in the database — a
 * ReactNode cannot be expressed as stored data without inventing a way to
 * turn data into elements, which is exactly what this design avoids.
 */
const DEMO_SLOTS: Record<string, Record<string, unknown>> = {
  "navigation/tabs": {
    items: [
      { value: "preview", label: "Preview", content: "The preview panel." },
      { value: "code", label: "Code", content: "The code panel." },
      { value: "docs", label: "Docs", content: "The docs panel." },
    ],
  },
  "tables/table": {
    columns: [
      { key: "file", header: "File" },
      { key: "size", header: "Size", align: "right" },
    ],
    rows: [
      { file: "api.ts", size: 4200 },
      { file: "utils.ts", size: 1100 },
      { file: "env.ts", size: 2800 },
    ],
  },
};

/** A sample tile for the layout previews, so the arrangement is visible. */
function DemoTile({ children }: { children: ReactNode }) {
  return (
    <div className="rounded border border-line-default bg-surface-raised px-3 py-2 text-center font-mono text-[0.6875rem] text-content-secondary">
      {children}
    </div>
  );
}

/**
 * Demo props that must be React elements.
 *
 * Kept separate from `DEMO_SLOTS` and expressed as a function because these
 * are JSX, which is precisely the thing that cannot be stored as data. That
 * boundary is the whole point of the registry design: anything requiring an
 * element is written here, in code, under version control.
 */
function demoElements(ref: string): Record<string, unknown> {
  switch (ref) {
    case "dialogs/modal":
      return { trigger: <Button variant="secondary">Open dialog</Button> };

    case "layouts/stack":
      return {
        children: (
          <>
            <DemoTile>First</DemoTile>
            <DemoTile>Second</DemoTile>
            <DemoTile>Third</DemoTile>
          </>
        ),
      };

    case "layouts/grid":
      return {
        children: (
          <>
            {["One", "Two", "Three", "Four", "Five", "Six"].map((label) => (
              <DemoTile key={label}>{label}</DemoTile>
            ))}
          </>
        ),
      };

    case "animations/reveal":
      return {
        children: (
          <DemoTile>
            Scroll-revealed content. The animation runs against scroll position, so it is static in
            this panel.
          </DemoTile>
        ),
      };

    default:
      return {};
  }
}

function ControlField({
  control,
  value,
  onChange,
}: {
  control: PreviewControl;
  value: unknown;
  onChange: (next: unknown) => void;
}) {
  const id = `preview-${control.name}`;
  const label = control.label ?? control.name;

  if (control.type === "boolean") {
    return (
      <label htmlFor={id} className="flex cursor-pointer items-center gap-2">
        <Checkbox
          id={id}
          checked={Boolean(value)}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span className="label-mono text-content-secondary">{label}</span>
      </label>
    );
  }

  if (control.type === "select") {
    return (
      <div>
        <Label htmlFor={id}>{label}</Label>
        <Select
          id={id}
          className="mt-1.5 w-full"
          value={String(value ?? "")}
          onChange={(event) => onChange(event.target.value)}
        >
          {control.options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </Select>
      </div>
    );
  }

  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <FieldInput
        id={id}
        className="mt-1.5"
        value={String(value ?? "")}
        placeholder={control.placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

export function ComponentPreview({
  registryRef,
  config,
  name,
}: {
  registryRef: string;
  config: PreviewConfig;
  name: string;
}) {
  const entry = resolveRegistryEntry(registryRef);

  const [props, setProps] = useState<Record<string, unknown>>(() => initialPreviewProps(config));
  const [viewport, setViewport] = useState<ViewportKey>("full");
  const [forcedTheme, setForcedTheme] = useState<"dark" | "light" | null>(null);

  if (!entry) {
    return (
      <div className="rounded-lg border border-dashed border-accent-red/40 bg-accent-red/5 px-4 py-8 text-center">
        <p className="label-mono text-accent-red">Implementation not found</p>
        <p className="mx-auto mt-2 max-w-md font-mono text-[0.6875rem] leading-relaxed text-content-muted">
          No component is registered for{" "}
          <code className="text-content-secondary">{registryRef}</code>. Metadata can be published
          from the dashboard, but the implementation has to exist in the frontend registry first.
        </p>
      </div>
    );
  }

  const { Component } = entry;
  const demo = DEMO_SLOTS[registryRef] ?? {};
  const width = VIEWPORTS[viewport].width;

  // Element-valued demo props are applied last, so a `children` control in
  // the stored config cannot replace a slot that has to be real JSX.
  const rendered = <Component {...demo} {...props} {...demoElements(registryRef)} />;

  return (
    <div className="overflow-hidden rounded-lg border border-line-subtle">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle bg-surface-inset px-3 py-2">
        <div className="flex items-center gap-0.5" role="group" aria-label="Preview width">
          {(Object.keys(VIEWPORTS) as ViewportKey[]).map((key) => {
            const { label, Icon } = VIEWPORTS[key];
            return (
              <button
                key={key}
                type="button"
                aria-pressed={viewport === key}
                aria-label={label}
                title={label}
                onClick={() => setViewport(key)}
                className={cn(
                  "flex size-7 items-center justify-center rounded transition-colors",
                  viewport === key
                    ? "bg-surface-raised text-content-primary"
                    : "text-content-muted hover:text-content-primary",
                )}
              >
                <Icon className="size-3.5" />
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-0.5">
          {/* Forces a theme on the preview only, leaving the page alone, so
              both palettes can be checked without a round trip. */}
          <button
            type="button"
            aria-pressed={forcedTheme === "dark"}
            aria-label="Preview on dark"
            title="Preview on dark"
            onClick={() => setForcedTheme(forcedTheme === "dark" ? null : "dark")}
            className={cn(
              "flex size-7 items-center justify-center rounded transition-colors",
              forcedTheme === "dark"
                ? "bg-surface-raised text-content-primary"
                : "text-content-muted hover:text-content-primary",
            )}
          >
            <Moon className="size-3.5" />
          </button>
          <button
            type="button"
            aria-pressed={forcedTheme === "light"}
            aria-label="Preview on light"
            title="Preview on light"
            onClick={() => setForcedTheme(forcedTheme === "light" ? null : "light")}
            className={cn(
              "flex size-7 items-center justify-center rounded transition-colors",
              forcedTheme === "light"
                ? "bg-surface-raised text-content-primary"
                : "text-content-muted hover:text-content-primary",
            )}
          >
            <Sun className="size-3.5" />
          </button>

          {config.controls.length > 0 && (
            <button
              type="button"
              aria-label="Reset controls"
              title="Reset controls"
              onClick={() => setProps(initialPreviewProps(config))}
              className="ml-1 flex size-7 items-center justify-center rounded text-content-muted transition-colors hover:text-content-primary"
            >
              <RotateCcw className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Stage */}
      <div
        // `.light` / `.dark` scope the design tokens, so forcing one here
        // re-themes only this subtree.
        className={cn(
          "flex min-h-40 items-center justify-center bg-surface-base p-6",
          forcedTheme === "light" && "light",
          forcedTheme === "dark" && "dark",
        )}
      >
        <div
          style={width ? { width, maxWidth: "100%" } : undefined}
          className={cn(
            "flex items-center justify-center",
            width ? "rounded border border-dashed border-line-subtle p-4" : "w-full",
          )}
        >
          <PreviewErrorBoundary name={name} resetKey={JSON.stringify(props)}>
            {rendered}
          </PreviewErrorBoundary>
        </div>
      </div>

      {/* Controls */}
      {config.controls.length > 0 && (
        <div className="grid gap-3 border-t border-line-subtle bg-surface-inset px-3 py-3 sm:grid-cols-2 lg:grid-cols-3">
          {config.controls.map((control) => (
            <ControlField
              key={control.name}
              control={control}
              value={props[control.name]}
              onChange={(next) => setProps((current) => ({ ...current, [control.name]: next }))}
            />
          ))}
        </div>
      )}
    </div>
  );
}
