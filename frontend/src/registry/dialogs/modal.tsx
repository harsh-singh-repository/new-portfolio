"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Modal
 *
 * Built on Radix Dialog rather than hand-rolled. Focus trapping, restoring
 * focus to the trigger on close, scroll locking, `Escape` handling and the
 * `aria-modal` wiring are each easy to get subtly wrong, and getting any one
 * of them wrong makes the dialog unusable with a keyboard or screen reader.
 *
 * A description is required by Radix for `aria-describedby`; when there is
 * genuinely nothing to describe, pass `description={null}` and it is hidden
 * from the accessibility tree instead of being omitted.
 */
export interface ModalProps {
  trigger: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

export function Modal({
  trigger,
  title,
  description,
  children,
  footer,
  open,
  onOpenChange,
  className,
}: ModalProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay
          className={cn(
            "fixed inset-0 z-50 bg-surface-base/70 backdrop-blur-[2px]",
            "data-[state=open]:animate-in data-[state=open]:fade-in-0",
            "data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
          )}
        />

        <Dialog.Content
          className={cn(
            "fixed top-1/2 left-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2",
            "rounded-lg border border-line-strong bg-surface-raised p-4 shadow-xl",
            "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
            "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
            className,
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <Dialog.Title className="text-sm font-medium text-content-primary">
              {title}
            </Dialog.Title>
            <Dialog.Close
              aria-label="Close"
              className="rounded text-content-muted transition-colors hover:text-content-primary"
            >
              <X className="size-4" />
            </Dialog.Close>
          </div>

          {description === null ? (
            <Dialog.Description className="sr-only">{title}</Dialog.Description>
          ) : (
            description && (
              <Dialog.Description className="mt-1.5 text-xs leading-relaxed text-content-muted">
                {description}
              </Dialog.Description>
            )
          )}

          {children && <div className="mt-4 text-sm text-content-secondary">{children}</div>}

          {footer && <div className="mt-5 flex justify-end gap-2">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
