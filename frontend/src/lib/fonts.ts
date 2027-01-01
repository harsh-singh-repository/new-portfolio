import { JetBrains_Mono, Manrope, Space_Grotesk } from "next/font/google";

/**
 * Typeface pairing.
 *
 * Space Grotesk for headings — a proportional grotesque drawn as a companion
 * to monospace design, so its headings sit naturally beside the mono labels
 * this site leans on. Manrope for body and UI: open apertures and a tall
 * x-height, which is what keeps 15px secondary text legible on near-black
 * surfaces. JetBrains Mono stays the technical voice: stack labels, code,
 * metadata, timestamps.
 *
 * All three are variable fonts, so `weight` is omitted deliberately — the full
 * axis ships in one file rather than a static instance per weight used.
 */

export const sans = Manrope({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans-stack",
});

export const display = Space_Grotesk({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display-stack",
});

export const mono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-mono-stack",
  weight: ["400", "500", "600"],
});

export const fontVariables = `${sans.variable} ${display.variable} ${mono.variable}`;
