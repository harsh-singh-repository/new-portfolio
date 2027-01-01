import type { Variants } from "framer-motion";

/**
 * Sequential scroll reveal.
 *
 * A three-level variant set — group, card, item — for revealing a grid of
 * cards one after another, each card then revealing its own text. Levels are
 * driven entirely by Framer Motion's variant propagation: only the group
 * carries `initial`/`whileInView`, and the card and item variants inherit the
 * active label through context. Nothing below the group needs its own trigger.
 *
 * This is deliberately separate from `Reveal`, which is the site-wide default:
 * `Reveal` is a JS-free scroll-driven CSS animation that renders visible and
 * layers motion on top, whereas this set server-renders `opacity: 0` and needs
 * hydration. It is applied only where the staged, per-element sequence is
 * worth that cost, not as a global replacement.
 */
type SequenceVariants = {
  /** The grid. Holds the card-to-card stagger; has no visual state of its own. */
  group: Variants;
  /** One card. Fades and rises out of a slight scale-down. */
  card: Variants;
  /** One text block inside a card. Staggered behind its own card. */
  item: Variants;
};

/** Ease-out with a long tail — movement arrives quickly, then settles. */
const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const MOVING: SequenceVariants = {
  group: {
    hidden: {},
    visible: { transition: { staggerChildren: 0.18, delayChildren: 0.05 } },
  },
  card: {
    hidden: { opacity: 0, y: 30, scale: 0.96 },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        duration: 0.6,
        ease: EASE,
        /**
         * Not `when: "beforeChildren"`. The heading starts while the card is
         * still settling, which reads as one movement instead of two; waiting
         * for the full 0.6s first makes the last card in the grid feel slow.
         */
        delayChildren: 0.2,
        staggerChildren: 0.1,
      },
    },
  },
  item: {
    // Transform only, never layout properties: `y` and `opacity` are composited
    // and cannot shift anything around them mid-animation.
    hidden: { opacity: 0, y: 8 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } },
  },
};

/**
 * Reduced-motion set.
 *
 * Fully disabled rather than shortened. Both labels resolve to the finished
 * state, so the cards are painted complete on first render and the viewport
 * trigger becomes a no-op — which also removes the one failure mode this
 * approach has, where content stays invisible if the observer never fires.
 */
const STILL: SequenceVariants = {
  group: { hidden: {}, visible: {} },
  card: {
    hidden: { opacity: 1, y: 0, scale: 1 },
    visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0 } },
  },
  item: {
    hidden: { opacity: 1, y: 0 },
    visible: { opacity: 1, y: 0, transition: { duration: 0 } },
  },
};

/**
 * The variant set for the current motion preference.
 *
 * Both sets are module constants, so the returned object is referentially
 * stable and passing it to `motion` components causes no re-renders.
 *
 * @param reduce The value of `useReducedMotion()`.
 */
export function sequenceVariants(reduce: boolean | null): SequenceVariants {
  return reduce ? STILL : MOVING;
}
