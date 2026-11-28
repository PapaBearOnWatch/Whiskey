import React, { useCallback, useEffect, useMemo, useState } from "react";
import { APPROVED_RESEARCH_SOURCES, ResearchStory } from "../research";
import { SharePublishPanel } from "./SharePublishPanel";

const RESEARCH_API = "http://127.0.0.1:3002";
const GENERATION_API = "http://127.0.0.1:3001";
const APPROVED_STATUS = "Approved by human editor";

const card = "rounded-2xl border border-[#e4e6de] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]";

export interface DesktopStatus {
  research: string;
  generation: string;
  ollama: string;
  model: string;
  dataDirectory: string;
  appVersion: string;
}

export interface Approval {
  approvalStatus?: string;
  approvedBy?: string;
  approvedAt?: string;
}

export type DashboardDestination = "queue" | "sources-needing-review" | "retrieval-issues" | "drafts-awaiting-review" | "completed" | "fact-check";

export type ServiceState = "checking" | "online" | "offline";

export interface ServiceHealth {
  research: ServiceState;
  generation: ServiceState;
  checkedAt: Date | null;
  refresh: () => void;
}

function readStoredState<T>(key: string, fallback: () => T): T {
  if (typeof window === "undefined") return fallback();
  try {
    const stored = window.localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T) : fallback();
  } catch {
    return fallback();
  }
}

function writeStoredState(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage write failures in restricted environments.
  }
}

function getDismissedStoryIds(): string[] {
  return readStoredState<string[]>("whiskey-dismissed-stories", () => []);
}

function setDismissedStoryIds(ids: string[]) {
  writeStoredState("whiskey-dismissed-stories", ids);
}

function getLiveUrlStoryMap(): Map<string, ResearchStory> {
  return readStoredState<Map<string, ResearchStory>>("whiskey-live-url-story-map", () => new Map());
}

function setLiveUrlStoryMap(map: Map<string, ResearchStory>) {
  writeStoredState("whiskey-live-url-story-map", map);
}

function formatDate(timestamp: string | Date): string {
  return new Date(timestamp).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

async function probe(url: string): Promise<ServiceState> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
    return response.ok ? "online" : "offline";
  } catch {
    return "offline";
  }
}

export function useServiceHealth(): ServiceHealth {
  const [research, setResearch] = useState<ServiceState>("checking");
  const [generation, setGeneration] = useState<ServiceState>("checking");
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const refresh = useCallback(() => {
    void Promise.all([
      probe(`${RESEARCH_API}/api/health`),
      probe(`${GENERATION_API}/api/health`),
    ]).then(([r, g]) => {
      setResearch(r);
      setGeneration(g);
      setCheckedAt(new Date());
    });
  }, []);
  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, 20000);
    return () => window.clearInterval(timer);
  }, [refresh]);
  return { research, generation, checkedAt, refresh };
}

export function ServiceBanner({ health }: { health: ServiceHealth }) {
  const down: string[] = [];
  if (health.research === "offline") down.push("research service (saving, search and source collection)");
  if (health.generation === "offline") down.push("drafting service (plain-language draft generation)");
  if (down.length === 0) return null;
  return (
    <div role="alert" className="mb-6 rounded-xl border border-[#d9b8b8] bg-[#fff6f6] px-5 py-4 text-sm leading-6 text-[#7a2c2c]">
      <p className="font-semibold">Some Whiskey services are not responding.</p>
      <p>Unavailable: {down.join("; ")}. Stored articles already on screen remain readable. Open Settings for diagnostics, or restart Whiskey.</p>
    </div>
  );
}
/* ------------------------------------------------------------- story row
 */

export function StoryRow({
  story,
  onOpen,
  actionLabel,
}: {
  story: ResearchStory;
  onOpen: (story: ResearchStory) => void;
  actionLabel?: string;
}) {
  const dismissed = getDismissedStoryIds();
  const dismissedId = dismissed.includes(story.id);
  const [expanded, setExpanded] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const handleDismiss = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (dismissedId) {
      setDismissedStoryIds(dismissed.filter((id) => id !== story.id));
    } else {
      setDismissedStoryIds([...dismissed, story.id]);
    }
  };

  const handleRetry = async (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setRetrying(true);
    try {
      const response = await fetch(`${RESEARCH_API}/api/research-cache/retry`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storyId: story.id }),
      });
      if (response.ok) {
        window.location.reload();
      } else {
        const body = await response.json().catch(() => null);
        window.alert(body?.error || "The retry request failed.");
      }
    } catch {
      window.alert("The retry request failed.");
    } finally {
      setRetrying(false);
    }
  };

  const sourceNeedsReview = story.sourceClassification !== "APPROVED_SOURCE";

  return (
    <article className="py-4">
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#9a7b2f]">{story.source}</p>
          <h3 className="mt-1 text-xl font-semibold text-[#233e34]">{story.title}</h3>
          <p className="mt-1 text-sm text-[#718078]">Published {formatDate(story.publishedAt)}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {retrying && <span className="text-xs text-[#718078]">Re-collectingâ€¦</span>}
          {!retrying && sourceNeedsReview && (
            <button
              type="button"
              onClick={handleRetry}
              className="rounded-lg border border-[#dce2d9] bg-white px-4 py-2 text-sm font-semibold text-[#26352f] hover:bg-[#f7f7f3]"
            >
              Re-collect
            </button>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            className="rounded-lg border border-[#dce2d9] bg-white px-4 py-2 text-sm font-semibold text-[#26352f] hover:bg-[#f7f7f3]"
          >
            {dismissedId ? "Un-dismiss" : "Dismiss"}
          </button>
          {actionLabel && (
            <button
              type="button"
              onClick={() => onOpen(story)}
              className="rounded-lg border border-[#dce2d9] bg-white px-4 py-2 text-sm font-semibold text-[#26352f] hover:bg-[#f7f7f3]"
            >
              {actionLabel}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

/* ---------------------------------------------------- article reader
 */
export function ArticleReaderSection({
  story,
  onDraft,
  onBrowse,
}: {
  story: ResearchStory | null;
  onDraft: (story: ResearchStory) => void;
  onBrowse: () => void;
}) {
  if (!story) {
    return (
      <section className={card}>
        <p className="text-sm text-[#78847c]">
          No article is selected. Choose one from the Research Queue, Search Archive or Completed Articles.
        </p>
        <button
          type="button"
          onClick={onBrowse}
          className="mt-4 rounded-lg bg-[#243b32] px-4 py-2 text-sm font-semibold text-white"
        >
          Go to Research Queue
        </button>
      </section>
    );
  }

  const sourceText = story.sourceText?.trim() ?? "";

  return (
    <section className={card}>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#9a7b2f]">{story.source}</p>
      <h3 className="mt-2 text-2xl font-semibold leading-snug text-[#233e34]">{story.title}</h3>
      <p className="mt-2 text-sm text-[#718078]">
        Published {formatDate(story.publishedAt)} Â·{" "}
        {story.sourceClassification === "APPROVED_SOURCE" ? "Approved source" : "Source review required"} Â·{" "}
        {story.submissionMethod === "manual" ? "Manually submitted" : "Automatically discovered"}
      </p>
      <div className="mt-3 flex flex-wrap gap-3 text-xs text-[#718078]">
        <span>Retrieval: {story.retrievalStatus ?? "not-attempted"}</span>
        <span>Text extraction: {story.extractionStatus ?? "not-attempted"}</span>
        {story.errorMessage && (
          <span className="font-medium text-[#9b3838]">{story.errorMessage}</span>
        )}
      </div>

      {sourceText && (
        <div className="mt-4">
          <h4 className="text-base font-semibold text-[#233e34]">Original text</h4>
          <p className="mt-2 text-sm leading-6 text-[#586e5f]">{sourceText}</p>
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-3">
        <a href={story.url} target="_blank" rel="noreferrer" className="text-sm font-medium text-[#526f5d] underline">
          View original source â†—
        </a>
        <button
          type="button"
          onClick={() => onDraft(story)}
          className="rounded-lg border border-[#dce2d9] bg-white px-4 py-2 text-sm font-semibold text-[#26352f] hover:bg-[#f7f7f3]"
        >
          {story.articleDraft ? "Open draft" : "Create plain-language draft"}
        </button>
      </div>

      {story.summary && (
        <>
          <h4 className="mt-4 text-lg font-semibold text-[#233e34]">Summary</h4>
          <p className="mt-1 text-sm leading-6 text-[#586e5f]">{story.summary}</p>
        </>
      )}

      {story.articleDraft ? (
        <div className="mt-4">
          <h4 className="text-base font-semibold text-[#233e34]">Generated article draft</h4>
          <p className="mt-2 text-sm leading-6 text-[#586e5f]">{story.articleDraft}</p>
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => onDraft(story)}
          className="rounded-lg border border-[#dce2d9] bg-white px-4 py-2 text-sm font-semibold text-[#26352f] hover:bg-[#f7f7f3]"
        >
          {story.articleDraft ? "Update draft" : "Create plain-language draft"}
        </button>
      </div>

      <SharePublishPanel story={story} />
    </section>
  );
}

/* ----------------------------------------------------------- dashboard
 */

export function DashboardSection({
  stories,
  health,
  onOpen,
  onNavigate,
}: {
  stories: ResearchStory[];
  health: ServiceHealth;
  onOpen: (story: ResearchStory) => void;
  onNavigate?: (destination: DashboardDestination) => void;
}) {
  const counts = useMemo(() => {
    const withDraft = stories.filter((story) => story.articleDraft?.trim());
    return {
      total: stories.length,
      approvedSource: stories.filter((story) => story.sourceClassification === "APPROVED_SOURCE").length,
      sourceReview: stories.filter((story) => story.sourceClassification !== "APPROVED_SOURCE").length,
      retrievalProblems: stories.filter(
        (story) => story.retrievalStatus === "failed" || story.extractionStatus === "failed",
      ).length,
      drafts: withDraft.length,
      awaitingReview: withDraft.filter((story) => story.draftStatus !== APPROVED_STATUS).length,
      completed: withDraft.filter((story) => story.draftStatus === APPROVED_STATUS).length,
    } as const;
  }, [stories]);

  const cards: Array<{
    label: string;
    value: number;
    detail: string;
    destination: DashboardDestination;
    ariaLabel: string;
  }> = [
    {
      label: "Stories in queue",
      value: counts.total,
      detail: `${counts.approvedSource} from approved sources`,
      destination: "queue",
      ariaLabel: "Go to Research Queue showing all stories in queue",
    },
    {
      label: "Source review required",
      value: counts.sourceReview,
      detail: "Outside the approved list",
      destination: "sources-needing-review",
      ariaLabel: "Go to Research Queue filtered to source review required",
    },
    {
      label: "Retrieval problems",
      value: counts.retrievalProblems,
      detail: "Fetch or text extraction failed",
      destination: "retrieval-issues",
      ariaLabel: "Go to Research Queue filtered to retrieval/extraction failures",
    },
    {
      label: "Drafts awaiting review",
      value: counts.awaitingReview,
      detail: `${counts.drafts} ${counts.drafts === 1 ? "draft" : "drafts"} saved in total`,
      destination: "drafts-awaiting-review",
      ariaLabel: "Go to Article Drafts filtered to drafts awaiting review",
    },
    {
      label: "Completed articles",
      value: counts.completed,
      detail: "Approved by a human editor",
      destination: "completed",
      ariaLabel: "Go to Completed Articles",
    },
  ];

  const recent = useMemo(
    () =>
      [...stories]
        .sort(
          (a, b) =>
            new Date(b.collectedAt || b.publishedAt).getTime() -
            new Date(a.collectedAt || a.publishedAt).getTime(),
        )
        .slice(0, 5),
    [stories],
  );

  const serviceLabel = (state: ServiceState) =>
    state === "online"
      ? "Online"
      : state === "checking"
        ? "Checking"
        : "Not responding";

  return (
    <>
      <section className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => onNavigate?.(item.destination)}
            aria-label={item.ariaLabel}
            className="rounded-2xl border border-[#e4e6de] bg-white p-5 text-left transition hover:border-[#b8c4b4] hover:bg-[#fafaf6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#243b32] focus-visible:outline-offset-2"
          >
            <p className="text-sm text-[#718078]">{item.label}</p>
            <p className="my-3 text-4xl font-semibold text-[#243b32]">{item.value}</p>
            <p className="text-xs text-[#89948c]">{item.detail}</p>
          </button>
        ))}
      </section>

      <section className={`${card} mb-8`}>
        <h3 className="text-xl font-semibold">Services</h3>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-xl bg-[#f5f7f2] p-4">
            <dt className="text-[#718078]">Research service</dt>
            <dd className="mt-1 font-semibold">{serviceLabel(health.research)}</dd>
          </div>
          <div className="rounded-xl bg-[#f5f7f2] p-4">
            <dt className="text-[#718078]">Drafting service</dt>
            <dd className="mt-1 font-semibold">{serviceLabel(health.generation)}</dd>
          </div>
        </dl>
      </section>

      <section className={card}>
        <h3 className="text-xl font-semibold">Recently collected</h3>
        {recent.length === 0 ? (
          <p className="mt-4 text-sm text-[#78847c]">
            No stories have been collected yet. Use Research Queue to reload approved sources or add an article.
          </p>
        ) : (
          <div className="mt-2 divide-y divide-[#e4e6de]">
            {recent.map((story) => (
              <StoryRow key={story.id} story={story} onOpen={onOpen} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}

/* --------------------------------------------------- approved sources
 */

export function ApprovedSourcesSection({ stories }: { stories: ResearchStory[] }) {
  const approvedCount = useMemo(
    () => stories.filter((story) => story.sourceClassification === "APPROVED_SOURCE").length,
    [stories],
  );
  const reviewCount = useMemo(
    () => stories.filter((story) => story.sourceClassification !== "APPROVED_SOURCE").length,
    [stories],
  );

  return (
    <section className="space-y-6">
      <div className={card}>
        <h3 className="text-xl font-semibold">Approved research sources</h3>
        <p className="mt-2 text-sm text-[#718078]">
          These government and non-profit domains are trusted for automatic collection. Stories
          outside this list are flagged for source review before drafting.
        </p>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-xl bg-[#f5f7f2] p-4">
            <dt className="text-[#718078]">Collected from approved sources</dt>
            <dd className="mt-1 text-2xl font-semibold text-[#243b32]">{approvedCount}</dd>
          </div>
          <div className="rounded-xl bg-[#fff7f0] p-4">
            <dt className="text-[#718078]">Needing source review</dt>
            <dd className="mt-1 text-2xl font-semibold text-[#9a7b2f]">{reviewCount}</dd>
          </div>
        </dl>
      </div>

      <div className={card}>
        <h3 className="text-xl font-semibold">Trusted source list</h3>
        <ul className="mt-3 space-y-2 text-sm">
          {APPROVED_RESEARCH_SOURCES.map((domain) => (
            <li key={domain} className="flex items-center justify-between rounded-lg bg-[#f7f7f3] px-3 py-2">
              <span className="text-[#586e5f]">{domain.replace(/^www\./, "")}</span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  approvedCount > 0
                    ? "bg-[#edf5ec] text-[#45604f]"
                    : "bg-[#f1f5f0] text-[#718078]"
                }`}
              >
                Active
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-[#718078]">
          Sources in this list are crawled on a schedule and their stories enter the Research Queue as
          approved material. Manually added URLs from other domains are marked for your review.
        </p>
      </div>
    </section>
  );
}

/* --------------------------------------------------- search archive
 */

export function SearchArchiveSection({
  stories,
  onOpen,
}: {
  stories: ResearchStory[];
  onOpen: (story: ResearchStory) => void;
}) {
  const [query, setQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState<ResearchStory[]>([]);

  const handleSearch = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const trimmed = query.trim();
      if (trimmed.length < 2) return;

      setIsSearching(true);
      try {
        const lowered = trimmed.toLowerCase();
        const matched = stories.filter(
          (story) =>
            story.title.toLowerCase().includes(lowered) ||
            story.source.toLowerCase().includes(lowered) ||
            (story.articleDraft ? story.articleDraft.toLowerCase().includes(lowered) : false),
        );
        setResults(matched);
      } catch {
        setResults([]);
      } finally {
        setIsSearching(false);
      }
    },
    [query, stories],
  );

  const showForm = results.length === 0 && !isSearching;

  return (
    <section className="space-y-6">
      <form onSubmit={handleSearch} className="space-y-3">
        <label htmlFor="archive-search" className="block text-sm font-semibold text-[#26352f]">
          Search collected articles
        </label>
        <div className="flex gap-2">
          <input
            id="archive-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="e.g. Medicare phone scams"
            disabled={isSearching}
            className="min-w-0 flex-1 rounded-lg border border-[#dce2d9] px-4 py-3 text-sm outline-none focus:border-[#819980]"
          />
          <button
            type="submit"
            disabled={isSearching || query.trim().length < 2}
            className="rounded-lg bg-[#243b32] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {isSearching ? "Searchingâ€¦" : "Search"}
          </button>
        </div>
        <p className="text-xs text-[#718078]">
          Searches {stories.length} collected articles. Drafts and source text are included in the match.
        </p>
      </form>

      {results.length > 0 && (
        <>
          <p className="text-sm text-[#718078]">
            {results.length} match{results.length === 1 ? "" : "es"} found.
          </p>
          <div className="divide-y divide-[#e4e6de] rounded-xl border border-[#e4e6de] bg-white">
            {results.map((story) => (
              <article
                key={story.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#9a7b2f]">
                    {story.source}
                  </p>
                  <h4 className="mt-1 font-medium text-[#233e34]">{story.title}</h4>
                  <p className="mt-1 text-sm text-[#586e5f] line-clamp-2">{story.summary}</p>
                  <p className="mt-1 text-xs text-[#718078]">
                    Published {formatDate(story.publishedAt)} Â·{" "}
                    {story.draftStatus
                      ? `Draft status: ${story.draftStatus}`
                      : "No draft yet"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpen(story)}
                  className="rounded-lg border border-[#dce2d9] bg-white px-3 py-2 text-sm font-semibold text-[#26352f] hover:bg-[#f7f7f3]"
                >
                  Read
                </button>
              </article>
            ))}
          </div>
        </>
      )}

      {showForm && (
        <p className="text-sm text-[#78847c]">
          Enter at least two characters to search collected articles.
        </p>
      )}
    </section>
  );
}

/* --------------------------------------------------- completed articles
 */

export function CompletedArticlesSection({
  stories,
  onOpen,
}: {
  stories: ResearchStory[];
  onOpen: (story: ResearchStory) => void;
}) {
  const completed = useMemo(
    () =>
      stories.filter(
        (story) =>
          story.draftStatus === APPROVED_STATUS && story.articleDraft?.trim(),
      ),
    [stories],
  );

  return (
    <section className="space-y-6">
      <div className={card}>
        <h3 className="text-xl font-semibold">Approved for publication</h3>
        <p className="mt-2 text-sm text-[#718078]">
          These articles have been approved by a human editor and are ready for final publication. Publication
          remains a manual step outside of Whiskey.
        </p>
      </div>

      {completed.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#cbd5c8] bg-[#fafbf8] p-6 text-sm text-[#78847c]">
          No completed articles yet. Drafts appear here once a human editor approves them.
        </div>
      ) : (
        <div className="divide-y divide-[#e4e6de] rounded-xl border border-[#e4e6de] bg-white">
          {completed.map((story) => (
            <article key={story.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#9a7b2f]">
                    {story.source}
                  </p>
                  <h4 className="mt-1 font-semibold text-[#233e34]">{story.title}</h4>
                  <p className="mt-1 text-sm text-[#718078]">
                    Approved {story.draftUpdatedAt ? formatDate(story.draftUpdatedAt) : "â€”"}
                  </p>
                  {story.articleDraft && (
                    <p className="mt-2 text-sm leading-6 text-[#586e5f] line-clamp-3">
                      {story.articleDraft.slice(0, 300)}
                      {story.articleDraft.length > 300 && "â€¦"}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onOpen(story)}
                  className="rounded-lg border border-[#dce2d9] bg-white px-4 py-2 text-sm font-semibold text-[#26352f] hover:bg-[#f7f7f3]"
                >
                  Open
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

/* ----------------------------------------------------------- settings
 */

export function SettingsSection({
  health,
  storyCount,
}: {
  health: ServiceHealth;
  storyCount: number;
}) {
  const serviceLabel = (state: ServiceState) =>
    state === "online"
      ? "Online"
      : state === "checking"
        ? "Checkingâ€¦"
        : "Not responding";

  const lastChecked = health.checkedAt
    ? formatDate(health.checkedAt) + " at " + health.checkedAt.toLocaleTimeString()
    : "Not yet";

  return (
    <section className="space-y-6">
      <div className={card}>
        <h3 className="text-xl font-semibold">Whiskey services</h3>
        <p className="mt-2 text-sm text-[#718078]">
          Whiskey depends on two local services. If either is offline, the corresponding features are
          unavailable until the service comes back or Whiskey is restarted.
        </p>

        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-[#f5f7f2] p-4">
            <dt className="text-sm text-[#718078]">Research service (port 3002)</dt>
            <dd className="mt-1 font-semibold text-[#243b32]">{serviceLabel(health.research)}</dd>
            <dd className="mt-1 text-xs text-[#718078]">
              Source collection, article search, and draft persistence.
            </dd>
          </div>
          <div className="rounded-xl bg-[#f5f7f2] p-4">
            <dt className="text-sm text-[#718078]">Drafting service (port 3001)</dt>
            <dd className="mt-1 font-semibold text-[#243b32]">{serviceLabel(health.generation)}</dd>
            <dd className="mt-1 text-xs text-[#718078]">
              Plain-language draft generation via the local AI model.
            </dd>
          </div>
        </dl>

        <div className="mt-4 flex items-center justify-between rounded-xl bg-[#f7f7f3] px-4 py-3 text-sm">
          <span className="text-[#718078]">Last checked</span>
          <span className="font-semibold text-[#26352f]">{lastChecked}</span>
        </div>

        <button
          type="button"
          onClick={health.refresh}
          className="mt-4 rounded-lg bg-[#243b32] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1e2f2a]"
        >
          Refresh service status
        </button>
      </div>

      <div className={card}>
        <h3 className="text-xl font-semibold">Research cache</h3>
        <p className="mt-2 text-sm text-[#718078]">
          {storyCount} {storyCount === 1 ? "story" : "stories"} are currently stored in the research
          cache. Dismissing a story hides it from the queue but does not delete it from the cache.
        </p>
      </div>
    </section>
  );
}


