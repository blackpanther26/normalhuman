import type { ReactNode } from "react";
import { ChevronLeft, Menu, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconButton } from "./common";

export function SidebarHeader({
  back,
  compose,
}: {
  back: () => void;
  compose: () => void;
}) {
  return (
    <>
      <div className="brand">
        <span />
        NormalHuman
        <span className="mobile ml-auto">
          <IconButton title="Back to inbox" action={back}>
            <ChevronLeft />
          </IconButton>
        </span>
      </div>
      <Button className="primary mb-4" onClick={compose}>
        <PenLine />
        Compose
      </Button>
    </>
  );
}

export function ListHeader({
  menu,
  compose,
  title,
  children,
}: {
  menu: () => void;
  compose: () => void;
  title: string;
  children: ReactNode;
}) {
  return (
    <header className="bar">
      <span className="mobile">
        <IconButton title="Folders" action={menu}>
          <Menu />
        </IconButton>
      </span>
      <h1
        title={title}
        className="mr-auto min-w-0 flex-1 truncate text-xl font-semibold"
      >
        {title}
      </h1>
      {children}
      <span className="mobile">
        <IconButton title="Compose" action={compose}>
          <PenLine />
        </IconButton>
      </span>
    </header>
  );
}
