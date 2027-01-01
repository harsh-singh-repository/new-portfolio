"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ReactNode } from "react";

/**
 * Dark is the designed default; light is a supported alternate.
 *
 * `attribute="class"` makes next-themes toggle `.light` / `.dark` on <html>,
 * which is what the token overrides in globals.css key off.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      disableTransitionOnChange={false}
      themes={["dark", "light"]}
    >
      {children}
    </NextThemesProvider>
  );
}
