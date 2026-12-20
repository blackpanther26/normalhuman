import type { ReactNode } from "react";
import { PanelGroup, PanelResizeHandle } from "react-resizable-panels";
export { Panel as ResizablePanel } from "react-resizable-panels";

export function ResizablePanelGroup({ children }: { children: ReactNode }) {
  return (
    <PanelGroup direction="horizontal" className="flex h-full w-full">
      {children}
    </PanelGroup>
  );
}

export function ResizableHandle() {
  return (
    <PanelResizeHandle className="relative w-px bg-border after:absolute after:inset-y-0 after:left-1/2 after:w-1 after:-translate-x-1/2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-offset-1" />
  );
}
