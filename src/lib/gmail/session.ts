import { openDB } from "idb";

// Encrypt the Gmail token and optional AI proof together for this tab.
// Only this tab has the ciphertext. The non-exportable key is shared per account
// so sign-out can also invalidate a suspended tab's saved session.
const slot = "normalhuman.gmail.session.v1";
type Saved = {
  email: string;
  until: number;
  token: string;
  client: string;
  proof?: string;
};
const keys = () =>
  openDB("normalhuman.session-keys", 1, {
    upgrade(db) {
      db.createObjectStore("keys");
    },
  });
function clearTab() {
  try {
    sessionStorage.removeItem(slot);
  } catch {
    /* Storage disabled. */
  }
}
export async function forget(email?: string) {
  clearTab();
  if (!email) return;
  const db = await keys();
  try {
    await db.delete("keys", email);
  } finally {
    db.close();
  }
}
export async function remember(data: Saved) {
  clearTab();
  const db = await keys();
  try {
    const fresh = await crypto.subtle.generateKey(
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
    const tx = db.transaction("keys", "readwrite");
    const existing = (await tx.store.get(data.email)) as CryptoKey | undefined;
    if (!existing) await tx.store.put(fresh, data.email);
    await tx.done;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      existing ?? fresh,
      new TextEncoder().encode(JSON.stringify(data)),
    );
    sessionStorage.setItem(
      slot,
      JSON.stringify({
        email: data.email,
        iv: [...iv],
        data: [...new Uint8Array(encrypted)],
      }),
    );
  } finally {
    db.close();
  }
}
export async function restore(client: string): Promise<Saved | undefined> {
  try {
    const raw = sessionStorage.getItem(slot);
    if (!raw) return;
    const wrapped = JSON.parse(raw);
    const db = await keys();
    try {
      const key = (await db.get("keys", wrapped.email)) as
        CryptoKey | undefined;
      if (key) {
        const plain = await crypto.subtle.decrypt(
          { name: "AES-GCM", iv: new Uint8Array(wrapped.iv) },
          key,
          new Uint8Array(wrapped.data),
        );
        const saved: Saved = JSON.parse(new TextDecoder().decode(plain));
        if (
          saved.client === client &&
          saved.email === wrapped.email &&
          saved.until > Date.now() + 15000
        )
          return saved;
      }
    } finally {
      db.close();
    }
  } catch {
    /* A corrupt, expired or inaccessible session requires login. */
  }
  clearTab();
}
