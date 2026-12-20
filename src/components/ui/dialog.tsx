"use client";

import type { ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";

type Props = {
  title: string;
  description: string;
  close: () => void;
  children: ReactNode;
  className?: string;
};

export function Modal({
  title,
  description,
  close,
  children,
  className,
}: Props) {
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content
          className={cn(
            "fixed left-1/2 top-1/2 z-50 grid max-h-[95dvh] w-[96vw] max-w-xl -translate-x-1/2 -translate-y-1/2 grid-cols-1 gap-4 overflow-auto rounded-xl border bg-background p-4 shadow-lg transition-opacity duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] motion-reduce:animate-none sm:rounded-lg sm:p-5",
            className,
          )}
        >
          <Dialog.Title className="pr-8 text-lg font-semibold leading-none tracking-tight">
            {title}
          </Dialog.Title>
          <Dialog.Description className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
            {description}
          </Dialog.Description>
          {children}
          <Dialog.Close className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-md opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2">
            <X className="h-4 w-4" />
            <span className="sr-only">Close</span>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
