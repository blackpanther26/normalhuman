import type { ComponentProps } from "react";
import { ChevronDown } from "lucide-react";

export function Select({ children, ...props }: ComponentProps<"select">) {
  return (
    <div className="select-control">
      <select {...props}>{children}</select>
      <ChevronDown aria-hidden />
    </div>
  );
}
