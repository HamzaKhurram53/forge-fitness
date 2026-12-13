"use client";

import { useEffect, useState } from "react";
import BadgeIcon from "@/components/BadgeIcon";
import { BADGES, type BoardEntry, type LeaderboardData } from "@/lib/badges";
import { prettyDate } from "@/lib/dates";

/**
 * Homepage leaderboard + badges. The homepage is static, so this section
 * fetches /api/leaderboard (cached ~5 min) in the browser — check-ins show
 * up through the day without slowing the page down. Only public-safe data
 * arrives here: first name + last initial and counts.
 */

type Tab = "month" | "streaks" | "alltime";

const badgeName = (id: string) => BADGES.find((b) => b.id === id)?.name ?? id;

function FlameIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3c1 3-1.5 4.5-2.8 6C8 10.6 7 12 7 14a5 5 0 0 0 10 0c0-1.8-.8-3.2-1.8-4.6-.4 1-1 1.7-2 2.1.3-2.7-.2-5.9-1.2-8.5Z" />
    </svg>
  );
}

function Board({ entries, tab }: { entries: BoardEntry[]; tab: Tab }) {
  if (entries.length === 0) {
    return (
      <p className="muted lb-empty">
        {tab === "streaks"
          ? "No active streaks yet — train two days in a row to start one."
          : "No visits on the board yet — be the first to scan the entrance QR."}
      </p>
    );
  }
  return (
    <ol className="lb-list">
      {entries.map((e, i) => (
        <li key={`${e.name}-${i}`} className={`lb-row${i < 3 ? ` lb-top lb-top-${i + 1}` : ""}`}>
          <span className="lb-rank" aria-label={`Rank ${i + 1}`}>{i + 1}</span>
          <span className="lb-name">
            {e.name}
            {e.badges > 0 && (
              <span className="lb-badges" title={`${e.badges} badge${e.badges === 1 ? "" : "s"} earned`}>
                <BadgeIcon id="loyal" size={13} /> {e.badges}
              </span>
            )}
          </span>
          <span className="lb-metric">
            {tab === "month" && <><strong>{e.monthVisits}</strong> visit{e.monthVisits === 1 ? "" : "s"}</>}
            {tab === "streaks" && <><span className="lb-flame"><FlameIcon /></span><strong>{e.streak}</strong> day{e.streak === 1 ? "" : "s"}</>}
            {tab === "alltime" && <><strong>{e.totalVisits}</strong> visit{e.totalVisits === 1 ? "" : "s"}</>}
          </span>
          <span className="lb-sub muted small">
            {tab === "month" && e.streak >= 2 ? `${e.streak}-day streak` : ""}
            {tab === "streaks" ? `${e.monthVisits} this month` : ""}
            {tab === "alltime" && e.streak >= 2 ? `${e.streak}-day streak` : ""}
          </span>
        </li>
      ))}
    </ol>
  );
}

export default function LeaderboardSection() {
  const [data, setData] = useState<LeaderboardData | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<Tab>("month");

  useEffect(() => {
    let live = true;
    fetch("/api/leaderboard")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: LeaderboardData) => { if (live) setData(d); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, []);

  const mom = data?.memberOfMonth ?? null;
  const entries = !data ? []
    : tab === "month" ? data.monthBoard
    : tab === "streaks" ? data.streakBoard
    : data.allTimeBoard;

  return (
    <section id="leaderboard" style={{ paddingTop: 64 }} aria-label="Member leaderboard and badges">
      <p className="eyebrow">Forge leaderboard</p>
      <h2 style={{ fontSize: 36 }}>Members making it happen</h2>
      <p className="muted" style={{ maxWidth: 760 }}>
        Every entrance-QR check-in counts. Climb the board, build a streak and
        earn badges — consistency is what gets forged here.
      </p>

      <div className="grid g2" style={{ alignItems: "start", marginTop: 20 }}>
        {/* Member of the month spotlight */}
        <article className="card lb-spotlight">
          <p className="eyebrow">Member of the month{data?.monthLabel ? ` · ${data.monthLabel}` : ""}</p>
          {!data && !failed ? (
            <p className="muted lb-loading" aria-live="polite">Loading the board…</p>
          ) : mom ? (
            <>
              <div className="lb-spot-head">
                <span className="lb-spot-icon"><BadgeIcon id="century-club" size={44} /></span>
                <h3 className="lb-spot-name">{mom.name}</h3>
              </div>
              <div className="row" style={{ gap: 28, marginTop: 8 }}>
                <div><div className="stat">{mom.monthVisits}</div>
                  <p className="muted small" style={{ margin: 0 }}>visits this month</p></div>
                <div><div className="stat">{mom.streak}</div>
                  <p className="muted small" style={{ margin: 0 }}>day streak</p></div>
                <div><div className="stat">{mom.badges}</div>
                  <p className="muted small" style={{ margin: 0 }}>badges earned</p></div>
              </div>
              <p className="muted small" style={{ marginBottom: 0 }}>
                Most visits in {data?.monthLabel}. Think you can take the crown next month?
              </p>
            </>
          ) : (
            <>
              <h3 className="lb-spot-name">The crown is up for grabs</h3>
              <p className="muted" style={{ marginBottom: 0 }}>
                No visits on the board yet this month. Be the first — scan the
                entrance QR when you train and your name goes up here.
              </p>
            </>
          )}
        </article>

        {/* Boards */}
        <article className="card">
          <div className="lb-tabs" role="tablist" aria-label="Leaderboard views">
            {([
              ["month", data?.monthLabel ? `Most visits · ${data.monthLabel.split(" ")[0]}` : "Most visits"],
              ["streaks", "Longest streaks"],
              ["alltime", "All-time visits"],
            ] as [Tab, string][]).map(([key, label]) => (
              <button key={key} role="tab" aria-selected={tab === key}
                className={`lb-tab${tab === key ? " on" : ""}`}
                onClick={() => setTab(key)}>
                {label}
              </button>
            ))}
          </div>
          {!data && !failed ? (
            <div className="lb-skeleton" aria-live="polite" aria-label="Loading leaderboard">
              {[0, 1, 2, 3, 4].map((i) => <div key={i} className="lb-skel-row" />)}
            </div>
          ) : failed || (data && !data.available) ? (
            <p className="muted lb-empty">
              The board is warming up — check back after your next session.
            </p>
          ) : (
            <Board entries={entries} tab={tab} />
          )}
          <p className="muted small" style={{ marginBottom: 0 }}>
            Names shown as first name + initial. The board refreshes through the
            day — check in with the entrance QR to climb it.
          </p>
        </article>
      </div>

      {/* Latest badges */}
      {data && data.latestBadges.length > 0 && (
        <div style={{ marginTop: 28 }}>
          <h3 style={{ fontSize: 22 }}>Latest badges earned</h3>
          <ul className="lb-latest">
            {data.latestBadges.map((b, i) => (
              <li key={`${b.name}-${b.badgeId}-${b.date}-${i}`} className="lb-latest-item">
                <span className="lb-latest-icon"><BadgeIcon id={b.badgeId} size={20} /></span>
                <span><strong>{b.name}</strong> earned <strong>{badgeName(b.badgeId)}</strong></span>
                <span className="muted small">{prettyDate(b.date)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Badge catalogue */}
      <h3 style={{ fontSize: 28, marginTop: 44 }}>Badges to chase</h3>
      <p className="muted" style={{ maxWidth: 760 }}>
        Thirteen badges, all earned by showing up. Members can track their
        progress in the member portal.
      </p>
      <div className="lb-catalogue">
        {BADGES.map((b) => (
          <article className="card lb-badge-card" key={b.id}>
            <span className="lb-badge-icon"><BadgeIcon id={b.id} size={30} /></span>
            <h4>{b.name}</h4>
            <p className="lb-badge-criteria">{b.criteria}</p>
            <p className="muted small" style={{ margin: 0 }}>{b.blurb}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
