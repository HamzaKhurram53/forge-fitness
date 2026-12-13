import { NextResponse } from "next/server";
import { getLeaderboard, type LeaderboardData } from "@/lib/leaderboard";

/**
 * Public leaderboard JSON for the homepage section. Aggregates only —
 * first name + last initial and counts (see lib/leaderboard.ts); no roll
 * numbers, contact details or payment data ever leave the server.
 *
 * Freshness: the homepage itself is static (1h), so this route keeps the
 * board current instead — 5-minute in-memory cache per instance plus CDN
 * cache headers, so check-ins show up within ~5 minutes without the
 * homepage ever going dynamic or hitting the DB per visitor.
 */
let cache: { at: number; data: LeaderboardData } | null = null;
const TTL_MS = 5 * 60 * 1000;

export async function GET() {
  const now = Date.now();
  if (!cache || now - cache.at > TTL_MS) {
    cache = { at: now, data: await getLeaderboard() };
  }
  return NextResponse.json(cache.data, {
    headers: {
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
    },
  });
}
