import { Search, X } from "lucide-react";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { indexLimit, type Mode, type Filter } from "@/lib/gmail/index";
import type { useSearchWorker } from "./use-search-worker";

type Props = {
  search: {
    term: string;
    setTerm: (term: string) => void;
    mode: Mode | "gmail";
    setMode: (mode: Mode | "gmail") => void;
    filter: Filter;
    setFilter: (filter: Filter) => void;
    active: boolean;
  };
  find: () => void;
  clear: () => void;
  index: Pick<
    ReturnType<typeof useSearchWorker>,
    "info" | "problem" | "embed"
  > & {
    older?: string;
    loading?: boolean;
    more?: () => void;
  };
  guestAsk?: () => void;
};

export default function SearchControls({
  search,
  find,
  clear,
  index,
  guestAsk,
}: Props) {
  const { term, setTerm, mode, setMode, filter, setFilter, active } = search;
  return (
    <>
      <form
        className="mail-search"
        onSubmit={(e) => {
          e.preventDefault();
          find();
        }}
      >
        <div className="search-box">
          <Search aria-hidden />
          <input
            placeholder={
              guestAsk
                ? "Search sample mail…"
                : mode === "gmail"
                  ? "Search Gmail…"
                  : "Search indexed mail…"
            }
            aria-label="Search mail"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
          />
          {active && (
            <button
              aria-label="Clear"
              title="Clear search"
              type="button"
              onClick={clear}
            >
              <X aria-hidden />
            </button>
          )}
        </div>
        <div className="search-options">
          <Select
            aria-label="Search mode"
            value={mode}
            onChange={(e) => setMode(e.target.value as Mode | "gmail")}
          >
            <option value="keyword">Keyword</option>
            <option value="vector">Semantic</option>
            <option value="hybrid">Hybrid</option>
            {!guestAsk && <option value="gmail">Gmail</option>}
          </Select>
          <Select
            aria-label="Filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value as Filter)}
          >
            <option value="all">All</option>
            <option value="unread">Unread</option>
            <option value="star">Starred</option>
          </Select>
          <Button className="primary search-submit" size="sm" type="submit">
            Search
          </Button>
        </div>
      </form>
      <div className="index" aria-live="polite">
        {index.info && (
          <div className="index-status">
            <span>
              {index.info.count} indexed · {index.info.indexed} vectors
            </span>
            <span>{index.info.status}</span>
          </div>
        )}
        <div className="index-actions">
          {index.info && (
            <button onClick={index.embed}>
              {index.info.indexed
                ? "Update semantic index"
                : index.info.status.includes("unavailable")
                  ? "Retry semantic search"
                  : "Enable semantic search"}
            </button>
          )}
          {guestAsk && <button onClick={guestAsk}>Ask your inbox</button>}
          {index.info && index.older && index.info.count < indexLimit && (
            <button disabled={index.loading} onClick={index.more}>
              {index.loading ? "Loading…" : "Index older mail"}
            </button>
          )}
        </div>
        {index.info?.warning || index.problem ? (
          <p role="alert">
            {index.info?.warning} {index.problem}
          </p>
        ) : null}
      </div>
    </>
  );
}
