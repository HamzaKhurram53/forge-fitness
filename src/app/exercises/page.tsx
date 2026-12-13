import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import ExercisesSection from "@/components/ExercisesSection";
import { GYM } from "@/lib/config";

// Public, static page — same exercise library + nutrition calculator as
// the homepage section, shareable as its own link. No DB, no auth.
export const metadata: Metadata = {
  title: "Exercises & Nutrition — FORGE FITNESS",
  description:
    "Best exercises for every muscle group, plus a protein, carbs and calories calculator based on your weight, height and goal. FORGE FITNESS, DHA Phase 3, Lahore.",
};

export default function ExercisesPage() {
  return (
    <>
      <header className="ex-topbar">
        <div className="wrap ex-topbar-in">
          <Link className="ex-brand" href="/" aria-label="FORGE FITNESS home">
            <Image src="/logo.jpg" alt="" width={44} height={44} />
            <span>
              <strong>FORGE FITNESS</strong>
              <small>{GYM.tagline}</small>
            </span>
          </Link>
          <nav className="ex-topbar-links" aria-label="Main">
            <Link href="/#plans">Plans</Link>
            <Link href="/portal/login">Member portal</Link>
            <Link className="btn" href="/#join" style={{ padding: "10px 16px" }}>Join now</Link>
          </nav>
        </div>
      </header>

      <main className="wrap" style={{ paddingBottom: 8 }}>
        <ExercisesSection />
      </main>

      <footer>
        <div className="wrap row">
          <span>© FORGE FITNESS · {GYM.address} · {GYM.timings}</span>
          <span style={{ marginLeft: "auto" }}><Link href="/">Home</Link></span>
        </div>
      </footer>
    </>
  );
}
