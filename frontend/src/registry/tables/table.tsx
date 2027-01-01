"use client";

import { ChevronDown, ChevronUp, ChevronsUpDown } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Table
 *
 * A dense data table with sortable headers.
 *
 * Sorting is announced through `aria-sort` on the header cell rather than
 * being conveyed only by an icon, and the whole header is the button so the
 * hit target matches what it looks like.
 *
 * The table scrolls inside its own container, so a wide table never forces
 * the page itself to scroll sideways.
 */
export interface Column<TRow> {
  key: keyof TRow & string;
  header: ReactNode;
  /** Set false for columns where ordering is meaningless. */
  sortable?: boolean;
  align?: "left" | "right";
  render?: (row: TRow) => ReactNode;
}

export interface TableProps<TRow extends Record<string, unknown>> {
  columns: Array<Column<TRow>>;
  rows: TRow[];
  /** Stable row identity. Falls back to the index when omitted. */
  getRowId?: (row: TRow, index: number) => string;
  empty?: ReactNode;
  className?: string;
}

type SortState = { key: string; direction: "asc" | "desc" } | null;

export function Table<TRow extends Record<string, unknown>>({
  columns,
  rows,
  getRowId,
  empty = "No rows",
  className,
}: TableProps<TRow>) {
  const [sort, setSort] = useState<SortState>(null);

  const sorted = useMemo(() => {
    if (!sort) return rows;

    return [...rows].sort((a, b) => {
      const left = a[sort.key];
      const right = b[sort.key];

      // Numbers compare numerically; everything else falls back to a
      // locale-aware string comparison so "10" does not sort before "9".
      const result =
        typeof left === "number" && typeof right === "number"
          ? left - right
          : String(left ?? "").localeCompare(String(right ?? ""));

      return sort.direction === "asc" ? result : -result;
    });
  }, [rows, sort]);

  function toggleSort(key: string) {
    setSort((current) => {
      if (current?.key !== key) return { key, direction: "asc" };
      if (current.direction === "asc") return { key, direction: "desc" };
      // Third click clears sorting and restores the original order.
      return null;
    });
  }

  return (
    <div className={cn("overflow-x-auto rounded-lg border border-line-subtle", className)}>
      <table className="w-full border-collapse text-[0.8125rem]">
        <thead>
          <tr className="border-b border-line-subtle bg-surface-inset">
            {columns.map((column) => {
              const active = sort?.key === column.key;
              const ariaSort = active
                ? sort.direction === "asc"
                  ? "ascending"
                  : "descending"
                : "none";

              return (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={column.sortable === false ? undefined : ariaSort}
                  className={cn(
                    "font-mono text-[0.6875rem] tracking-[0.12em] text-content-faint uppercase",
                    column.align === "right" ? "text-right" : "text-left",
                  )}
                >
                  {column.sortable === false ? (
                    <span className="block px-3 py-2">{column.header}</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => toggleSort(column.key)}
                      className={cn(
                        "flex w-full items-center gap-1 px-3 py-2 transition-colors hover:text-content-secondary",
                        column.align === "right" && "justify-end",
                      )}
                    >
                      {column.header}
                      {active ? (
                        sort.direction === "asc" ? (
                          <ChevronUp className="size-3" />
                        ) : (
                          <ChevronDown className="size-3" />
                        )
                      ) : (
                        <ChevronsUpDown className="size-3 opacity-40" />
                      )}
                    </button>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>

        <tbody>
          {sorted.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                className="px-3 py-6 text-center font-mono text-[0.6875rem] text-content-muted"
              >
                {empty}
              </td>
            </tr>
          ) : (
            sorted.map((row, index) => (
              <tr
                key={getRowId?.(row, index) ?? String(index)}
                className="border-b border-line-subtle transition-colors last:border-0 hover:bg-surface-raised"
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={cn(
                      "px-3 py-2 text-content-secondary",
                      column.align === "right" && "text-right tabular-nums",
                    )}
                  >
                    {column.render ? column.render(row) : String(row[column.key] ?? "")}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
