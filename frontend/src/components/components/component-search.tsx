"use client";

import { Search, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { Input } from "@/components/ui/field";

/**
 * Search box for the component index.
 *
 * Pushes the term into the URL, debounced, so results are server-rendered and
 * a search is shareable and survives a reload. Filtering on the client would
 * be simpler but only works for whatever happens to be on the page already.
 */
export function ComponentSearch({ initial }: { initial: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [term, setTerm] = useState(initial);

  useEffect(() => {
    // Nothing to do while the box still matches the URL.
    if (term === initial) return;

    const timer = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (term) params.set("q", term);
      else params.delete("q");

      // `scroll: false` keeps the viewport still while typing.
      router.replace(`/components${params.size ? `?${params.toString()}` : ""}`, {
        scroll: false,
      });
    }, 300);

    return () => clearTimeout(timer);
  }, [term, initial, router, searchParams]);

  return (
    <div className="relative">
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-content-faint"
      />
      <Input
        type="search"
        aria-label="Search components"
        placeholder="Search components..."
        value={term}
        onChange={(event) => setTerm(event.target.value)}
        className="pr-8 pl-8"
      />
      {term && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => setTerm("")}
          className="absolute top-1/2 right-2 flex size-5 -translate-y-1/2 items-center justify-center rounded text-content-faint transition-colors hover:text-content-primary"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}
