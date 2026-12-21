import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useTheme } from "next-themes";
import { guestFolders } from "./sidebar";
import { Modal } from "@/components/ui/dialog";
type Actions = {
  go: (f: string) => void;
  compose: () => void;
  ask: () => void;
  reset: () => void;
  close: () => void;
};
export function useShortcuts(
  dialogOpen: boolean,
  commands: () => void,
  go: Actions["go"],
) {
  useEffect(() => {
    let prefix = 0;
    function keydown(e: KeyboardEvent) {
      if (dialogOpen) return;
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        commands();
        return;
      }
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        (e.target as HTMLElement).closest(
          "input,select,textarea,[contenteditable]",
        )
      )
        return;
      if (e.key === "g") prefix = Date.now();
      else if (Date.now() - prefix < 1200) {
        const target = (
          { i: "Inbox", s: "Sent", d: "Drafts" } as Record<string, string>
        )[e.key];
        if (target) go(target);
        prefix = 0;
      }
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [dialogOpen, commands, go]);
}
export function Commands({ go, compose, ask, reset, close }: Actions) {
  const [command, setCommand] = useState("");
  const { setTheme } = useTheme();
  const actions: [string, () => void][] = [
    ...guestFolders.map((f): [string, () => void] => [f, () => go(f)]),
    ["Compose", compose],
    ["Ask your inbox", ask],
    ["Dark theme", () => setTheme("dark")],
    ["Light theme", () => setTheme("light")],
    ["Reset guest", reset],
  ];
  const filtered = actions.filter(([s]) =>
    s.toLowerCase().includes(command.toLowerCase()),
  );
  return (
    <Modal
      title="Guest tools"
      close={close}
      description="Ctrl / ⌘ K opens commands. Press G then I, D or S for Inbox, Drafts or Sent."
    >
      <input
        className="field"
        placeholder="Find a command"
        value={command}
        onChange={(e) => setCommand(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && filtered.length) {
            close();
            filtered[0]![1]();
          }
        }}
      />
      <div className="grid">
        {filtered.map(([label, action]) => (
          <Button
            key={label}
            variant="ghost"
            className="justify-start"
            onClick={() => {
              close();
              action();
            }}
          >
            {label}
          </Button>
        ))}
        {!filtered.length && "No matching command"}
      </div>
    </Modal>
  );
}
