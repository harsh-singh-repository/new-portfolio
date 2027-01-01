import Link from "next/link";

import { Container } from "@/components/layout/container";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <Container className="flex min-h-[60vh] flex-col justify-center py-20">
      <p className="label-mono text-accent-red">404</p>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight text-content-primary">
        This page does not exist
      </h1>
      <p className="mt-2 max-w-prose text-sm leading-relaxed text-content-secondary">
        The link may be out of date, or the page may not have been built yet.
      </p>
      <div className="mt-6">
        <Button variant="secondary" asChild>
          <Link href="/">Back to home</Link>
        </Button>
      </div>
    </Container>
  );
}
