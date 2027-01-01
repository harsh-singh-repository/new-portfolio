import { Instrument_Sans, JetBrains_Mono } from "next/font/google";

/**
 * Typeface pairing.
 *
 * Instrument Sans for headings and prose — geometric, slightly narrow, and far
 * less ubiquitous than the usual portfolio default. JetBrains Mono for every
 * technical detail: stack labels, code, metadata, timestamps.
 */

export const sans = Instrument_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans-stack",
  weight: ["400", "500", "600", "700"],
});

export const mono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-mono-stack",
  weight: ["400", "500", "600"],
});

export const fontVariables = `${sans.variable} ${mono.variable}`;
