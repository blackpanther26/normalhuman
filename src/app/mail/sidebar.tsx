import Link from "next/link";
import { useState } from "react";
import { Command, LogOut } from "lucide-react";
import { accounts, type Account } from "@/lib/mail";
import { Select } from "@/components/ui/select";
import { Modal } from "@/components/ui/dialog";
import Folders, { folders } from "../gmail/list/folders";

export const guestFolders = [
  ...folders.map(([, title]) => title),
  "Done",
  "Snoozed",
  "Trash",
];

export default function Sidebar({
  account,
  switchTo,
  labels,
  createLabel,
  back,
  folder,
  go,
  compose,
  commands,
}: {
  account: Account;
  switchTo: (a: Account) => void;
  labels: string[];
  createLabel: (label: string) => void;
  back: () => void;
  folder: string;
  go: (f: string) => void;
  compose: () => void;
  commands: () => void;
}) {
  const [switching, setSwitching] = useState(false);
  return (
    <>
      <Folders
        folder={folders.find(([, title]) => title === folder)?.[0] ?? folder}
        go={(id) => go(folders.find(([key]) => key === id)?.[1] ?? id)}
        labels={labels.map((name) => ({ id: "#" + name, name }))}
        createLabel={createLabel}
        back={back}
        compose={compose}
        email={account}
        guestActions={
          <>
            <button onClick={() => setSwitching(true)}>
              <LogOut />
              Exit / switch
            </button>
            <button title="Commands (Ctrl / ⌘ K)" onClick={commands}>
              <Command />
              Guest tools
            </button>
          </>
        }
      />
      {switching && (
        <Modal
          title="Guest mode"
          description="Sample mail and drafts stay in this browser. Sending is simulated."
          close={() => setSwitching(false)}
        >
          <Select
            aria-label="Guest account"
            value={account}
            onChange={(e) => switchTo(e.target.value as Account)}
          >
            {accounts.map((address) => (
              <option key={address} value={address}>
                {address}
              </option>
            ))}
          </Select>
          <Link href="/" prefetch={false} className="accent underline">
            Exit guest mode
          </Link>
        </Modal>
      )}
    </>
  );
}
