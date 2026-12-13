import Link from "next/link";

/**
 * Search + feedback filter + pagination controls for AI history lists.
 * Plain GET form + links (searchParams), so it works without client JS
 * and the server does all filtering.
 */
export default function HistoryControls({
  basePath, q, feedback, page, pageCount, total, searchLabel, feedbackOptions,
}: {
  basePath: string;
  q: string;
  feedback: string;
  page: number;
  pageCount: number;
  total: number;
  searchLabel: string;
  feedbackOptions: { value: string; label: string }[];
}) {
  const href = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (feedback) params.set("feedback", feedback);
    if (p > 1) params.set("page", String(p));
    const s = params.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  return (
    <div>
      <form method="get" action={basePath} className="row" style={{ alignItems: "end", flexWrap: "wrap" }}>
        <div>
          <label htmlFor="history-q">{searchLabel}</label>
          <input id="history-q" name="q" type="search" defaultValue={q} placeholder="Search…" />
        </div>
        <div>
          <label htmlFor="history-feedback">Feedback</label>
          <select id="history-feedback" name="feedback" defaultValue={feedback}>
            <option value="">All</option>
            {feedbackOptions.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
            <option value="none">No feedback yet</option>
          </select>
        </div>
        <button className="btn ghost" type="submit">Filter</button>
        {(q || feedback) && <Link className="btn ghost" href={basePath}>Clear</Link>}
      </form>
      <p className="muted small">
        {total} result{total === 1 ? "" : "s"} · page {page} of {pageCount}
      </p>
      {pageCount > 1 && (
        <div className="row">
          {page > 1 && <Link className="btn ghost" href={href(page - 1)}>← Previous</Link>}
          {page < pageCount && <Link className="btn ghost" href={href(page + 1)}>Next →</Link>}
        </div>
      )}
    </div>
  );
}
