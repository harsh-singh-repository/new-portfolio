import type { CSSProperties, ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Reveal
 *
 * Fades content in as it scrolls into view, using a scroll-driven CSS
 * animation and no JavaScript at all.
 *
 * The usual implementation — an IntersectionObserver, or a motion library's
 * `whileInView` — starts the element at `opacity: 0` and reveals it once a
 * script runs. That means the content is invisible until hydration, and
 * invisible *permanently* if the script fails or is disabled. Here the
 * content is visible by default and the animation is layered on only where
 * `animation-timeline` is supported, so the failure mode is "no animation"
 * rather than "no page".
 *
 * Requires the keyframes and `@supports` block in the CSS below.
 */

export interface RevealProps {
  children: ReactNode;
  /**
   * Stagger between siblings, in animation-range percent. Small values read
   * best; 4 to 8 per item is usually enough.
   *
   * Expressed as a range shift rather than `animation-delay`, which has no
   * meaning on a scroll-driven timeline — the animation is tied to scroll
   * position, not to elapsed time.
   */
  delay?: number;
  /**
   * `blur` blurs the block out to sharp as it arrives; `lift` is a plain
   * fade-and-rise.
   *
   * Reach for `lift` when the block contains anything positioned `fixed`: an
   * animated `filter` makes its element the containing block for fixed
   * descendants, so an overlay inside a blurred wrapper would be positioned
   * against the wrapper rather than the viewport.
   */
  variant?: "blur" | "lift";
  className?: string;
}

export function Reveal({ children, delay = 0, variant = "blur", className }: RevealProps) {
  return (
    <div
      className={cn("reveal", variant === "blur" && "reveal-blur", className)}
      style={delay ? ({ "--reveal-shift": `${delay}%` } as CSSProperties) : undefined}
    >
      {children}
    </div>
  );
}

/*
Add to your global stylesheet:

@keyframes reveal-in {
  from { opacity: 0; transform: translateY(10px); }
  to   { opacity: 1; transform: translateY(0); }
}

@keyframes reveal-in-blur {
  from { opacity: 0; filter: blur(6px); transform: translateY(6px); }
  to   { opacity: 1; filter: blur(0);   transform: translateY(0); }
}

.reveal { --reveal-shift: 0%; }

@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .reveal {
      animation: reveal-in linear both;
      animation-timeline: view();
      animation-range: entry calc(2% + var(--reveal-shift))
                       entry calc(55% + var(--reveal-shift));
    }

    .reveal-blur { animation-name: reveal-in-blur; }
  }
}
*/

/*
One sizing rule worth knowing: `entry` is measured against the element's own
height, so wrapping something much taller than the viewport means its blur
resolves over its entire height of scrolling. Wrap the individual rows of a
long list, not the list.
*/
