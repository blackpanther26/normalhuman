import { Button } from "@/components/ui/button";
import { indexLimit, type Mode, type Filter } from "@/lib/gmail/index";
import type { Mailbox } from "../mailbox/use-mailbox";
export default function SearchControls({
  search,
  find,
  clear,
  index,
}: Pick<Mailbox, "search" | "find" | "index"> & { clear: () => void }) {
  const { term, setTerm, mode, setMode, filter, setFilter, active } = search;
  return (
    <>
      <form
        className="space-y-2 px-4 pb-3"
        onSubmit={(e) => {
          e.preventDefault();
          find();
        }}
      >
        <input
          className="field"
          placeholder={
            mode === "gmail" ? "Search Gmail…" : "Search indexed mail…"
          }
          aria-label="Search mail"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
        <div className="search-options">
          <select
            aria-label="Search mode"
            value={mode}
            onChange={(e) => setMode(e.target.value as Mode | "gmail")}
          >
            <option value="keyword">Keyword</option>
            <option value="vector">Semantic</option>
            <option value="hybrid">Hybrid</option>
            <option value="gmail">Gmail</option>
          </select>
          <select
            aria-label="Filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value as Filter)}
          >
            <option value="all">All</option>
            <option value="unread">Unread</option>
            <option value="star">Starred</option>
          </select>
          <Button className="search-submit" size="sm" type="submit">
            Search
          </Button>
          {active && (
            <button className="accent" type="button" onClick={clear}>
              Clear
            </button>
          )}
        </div>
      </form>
      <div className="index" aria-live="polite">
        <div className="index-status">
          <span>
            {index.info.count} indexed · {index.info.indexed} vectors
          </span>
          <span>{index.info.status}</span>
        </div>
        <div className="index-actions">
          <button onClick={index.embed}>
            {index.info.indexed
              ? "Update semantic index"
              : index.info.status.includes("unavailable")
                ? "Retry semantic search"
                : "Enable semantic search"}
          </button>
          {index.older && index.info.count < indexLimit && (
            <button disabled={index.loading} onClick={index.more}>
              {index.loading ? "Loading…" : "Index older mail"}
            </button>
          )}
        </div>
        {index.info.warning || index.problem ? (
          <p role="alert">
            {index.info.warning} {index.problem}
          </p>
        ) : null}
      </div>
    </>
  );
}
