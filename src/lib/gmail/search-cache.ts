import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Row } from "./index";

type Snapshot = { rows: Row[]; cursor?: string };
interface SearchDB extends DBSchema {
  cache: { key: string; value: Snapshot };
}

const snapshotKey = "minilm-v1";

export class SearchCache {
  private db?: IDBPDatabase<SearchDB>;
  warning = "";

  async restore(name: string, load: (data: Snapshot) => Promise<void>) {
    try {
      this.db = await openDB<SearchDB>(name, 2, {
        upgrade(store) {
          // Changes to the model, pooling or input text invalidate cached vectors.
          if (store.objectStoreNames.contains("cache"))
            store.deleteObjectStore("cache");
          store.createObjectStore("cache");
        },
        blocking: () => this.db?.close(),
      });
      const saved = await this.db.get("cache", snapshotKey);
      if (saved) await load(saved);
    } catch {
      this.disable("Storage unavailable. Search will use memory only.");
    }
  }

  async save(rows: Iterable<Row>, cursor?: string) {
    if (!this.db) return;
    try {
      await this.db.put(
        "cache",
        { rows: Array.from(rows), cursor },
        snapshotKey,
      );
    } catch {
      await this.db.clear("cache").catch(() => {});
      this.disable(
        "Index could not be saved. Free browser storage and refresh.",
      );
    }
  }

  private disable(warning: string) {
    this.warning = warning;
    this.db?.close();
    this.db = undefined;
  }
}
