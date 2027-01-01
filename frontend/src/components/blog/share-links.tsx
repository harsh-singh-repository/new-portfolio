"use client";

import { SiX } from "@icons-pack/react-simple-icons";
import { Check, Link2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { LinkedInIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * Social sharing.
 *
 * Intent URLs rather than platform SDKs: no third-party script, no tracking
 * pixel on a page that otherwise loads none, and nothing to break when a
 * network's embed API changes.
 */
export function ShareLinks({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timeout.current) clearTimeout(timeout.current);
    };
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Clipboard access can be denied; leave the idle state so the user can
      // tell nothing was copied.
      return;
    }
    setCopied(true);
    if (timeout.current) clearTimeout(timeout.current);
    timeout.current = setTimeout(() => setCopied(false), 1600);
  }

  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);

  const targets = [
    {
      label: "Share on X",
      href: `https://x.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`,
      Icon: SiX,
    },
    {
      label: "Share on LinkedIn",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
      Icon: LinkedInIcon,
    },
  ];

  return (
    <div className="flex items-center gap-1">
      <span className="label-mono mr-1.5 text-content-faint">Share</span>

      {targets.map(({ label, href, Icon }) => (
        <a
          key={label}
          href={href}
          target="_blank"
          rel="noreferrer noopener"
          aria-label={label}
          title={label}
          className="flex size-7 items-center justify-center rounded-md text-content-muted transition-colors hover:bg-surface-raised hover:text-content-primary"
        >
          <Icon className="size-3.5" />
        </a>
      ))}

      <button
        type="button"
        onClick={() => void copy()}
        aria-label={copied ? "Link copied" : "Copy link"}
        title={copied ? "Copied" : "Copy link"}
        className={cn(
          "relative flex size-7 items-center justify-center rounded-md transition-colors",
          copied
            ? "text-accent-green"
            : "text-content-muted hover:bg-surface-raised hover:text-content-primary",
        )}
      >
        <Link2
          aria-hidden
          className={cn(
            "absolute size-3.5 transition-[opacity,transform] duration-200 ease-out-quint",
            copied ? "scale-50 opacity-0" : "scale-100 opacity-100",
          )}
        />
        <Check
          aria-hidden
          className={cn(
            "absolute size-3.5 transition-[opacity,transform] duration-200 ease-spring",
            copied ? "scale-100 opacity-100" : "scale-50 opacity-0",
          )}
        />
        <span className="sr-only" aria-live="polite">
          {copied ? "Link copied to clipboard" : ""}
        </span>
      </button>
    </div>
  );
}
