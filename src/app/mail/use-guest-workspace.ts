import { useEffect, useState } from "react";
import { key, workspace, type Workspace } from "@/lib/mail";
import { seed } from "@/lib/sample-mail";
function load() {
  try {
    const raw = localStorage.getItem(key);
    return {
      data: raw === null ? seed(Date.now()) : workspace.parse(JSON.parse(raw)),
      invalid: false,
    };
  } catch {
    return { data: seed(Date.now()), invalid: true };
  }
}
function awaken(data: Workspace) {
  if (!data.threads.some((t) => t.wake && t.wake <= Date.now())) return data;
  return {
    ...data,
    threads: data.threads.map((t) =>
      t.wake && t.wake <= Date.now()
        ? { ...t, box: "Inbox" as const, wake: undefined }
        : t,
    ),
  };
}
export function useGuestWorkspace() {
  const [initial] = useState(load);
  const [data, setData] = useState(() => awaken(initial.data));
  const [invalid, setInvalid] = useState(initial.invalid);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (invalid) return;
    try {
      localStorage.setItem(key, JSON.stringify(data));
      queueMicrotask(() => setFailed(false));
    } catch {
      queueMicrotask(() => setFailed(true));
    }
  }, [data, invalid]);
  useEffect(() => {
    const timer = setInterval(() => setData(awaken), 15000);
    return () => clearInterval(timer);
  }, []);
  function refresh() {
    if (failed || invalid) return false;
    const saved = load();
    if (saved.invalid) {
      setInvalid(true);
      return false;
    }
    setData(awaken(saved.data));
    return true;
  }
  return { data, setData, failed, invalid, setInvalid, refresh };
}
