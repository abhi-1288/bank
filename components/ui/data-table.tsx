import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  align?: "left" | "right";
}

export function DataTable<T extends { [key: string]: unknown }>({
  columns,
  rows,
  empty = "No records found.",
}: {
  columns: Array<Column<T>>;
  rows: T[];
  empty?: string;
}) {
  if (rows.length === 0) {
    return (
      <div className="grid place-items-center px-5 py-14 text-center">
        <div>
          <div className="mx-auto grid size-11 place-items-center rounded-full bg-surface2 text-muted">—</div>
          <p className="mt-3 text-sm font-medium text-ink">{empty}</p>
          <p className="mt-1 text-xs text-muted">Try a different search or check back after setup is complete.</p>
        </div>
      </div>
    );
  }
  return (
    <div className="scroll-thin overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-line bg-surface2/60">
            {columns.map((column) => (
              <th
                key={column.key}
                className={cn(
                  "whitespace-nowrap px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-muted",
                  column.align === "right" && "text-right",
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-b border-line/70 last:border-0 hover:bg-surface2/50">
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={cn("whitespace-nowrap px-5 py-3.5 text-ink", column.align === "right" && "text-right")}
                >
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
