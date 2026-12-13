import Link from "next/link";
import ScrollJourney from "@/components/ScrollJourney";
import ExercisesSection from "@/components/ExercisesSection";
import LeaderboardSection from "@/components/LeaderboardSection";
import JoinForm from "@/components/JoinForm";
import { GYM, pkr, whatsappLink } from "@/lib/config";
import { todayKarachi } from "@/lib/dates";
import { getPlans } from "@/lib/data";
import { supabaseAnon } from "@/lib/supabase";

// Plans change rarely, so the homepage is rendered once and cached for an
// hour instead of hitting the database on every visit. Price edits in admin
// already call revalidatePath("/"), so a price change shows immediately.
export const revalidate = 3600;

export default async function Home() {
  const plans = await getPlans(supabaseAnon());
  const memberships = plans.filter((p) => p.kind === "membership");
  const admission = plans.find((p) => p.slug === "admission");
  const pt = plans.find((p) => p.slug === "personal_training");
  return (
    <>
      {/* The homepage opens as a cinematic scroll journey: scrolling flies
          the camera through the 3D gym while typography scenes and glass
          membership cards crossfade in sync. Poster + hero are
          server-rendered; Three.js lazy-loads on top. */}
      <ScrollJourney memberships={memberships} admission={admission} pt={pt} />

      <main className="wrap">
        <section id="why" className="grid g3" aria-label="Why Forge" style={{ paddingTop: 56 }}>
          {[["Strength floor", "Barbells, racks and plates for real progressive training — not a hotel gym."],
            ["Conditioning", "Cardio and conditioning work built into your week, so strength comes with an engine."],
            ["Personal training", `One-to-one coaching, programming and accountability${pt ? ` for ${pkr(pt.price_pkr)}` : ""}.`],
          ].map(([t, d]) => (
            <article className="card" key={t}><p className="eyebrow">Forge</p><h3>{t}</h3><p className="muted">{d}</p></article>
          ))}
        </section>

        <section id="plans" style={{ paddingTop: 64 }}>
          <p className="eyebrow">Membership</p><h2 style={{ fontSize: 36 }}>Simple, honest pricing</h2>
          <p className="muted">One-time admission {admission ? pkr(admission.price_pkr) : ""}. No hidden charges. Pay by cash, bank transfer, Easypaisa, JazzCash or card at reception.</p>
          <div className="grid g3" style={{ marginTop: 20 }}>
            {memberships.map((p) => (
              <article className="card" key={p.slug}>
                <h3>{p.name}</h3>
                <p className="price">{pkr(p.price_pkr)} <small>{p.duration_months === 1 ? "/ month" : `/ ${p.duration_months} months`}</small></p>
                {p.duration_months && p.duration_months > 1
                  ? <p className="muted small">Works out to {pkr(p.price_pkr / p.duration_months)} a month.</p> : null}
                <p className="muted small">Full gym access, {GYM.timings}.</p>
                <a className="btn ghost" href="#join">Choose {p.name}</a>
              </article>
            ))}
            {pt && (
              <article className="card"><p className="eyebrow">Add-on</p><h3>{pt.name}</h3>
                <p className="price">{pkr(pt.price_pkr)}</p>
                <p className="muted small">Dedicated coach, custom programme and progress tracking. Ask at reception or on WhatsApp.</p></article>
            )}
          </div>
        </section>

        <ExercisesSection />

        <LeaderboardSection />

        <section id="join" className="grid g2" style={{ paddingTop: 64, alignItems: "start" }}>
          <div>
            <p className="eyebrow">Join</p><h2 style={{ fontSize: 36 }}>Your first session starts here</h2>
            <p className="muted">Fill this in and your details land straight in our system. We confirm your
              membership and take payment at the gym, then your expiry date and renewal reminders are tracked automatically.</p>
            <div className="card" id="visit" style={{ marginTop: 20 }}>
              <h3>Visit us</h3>
              <p>{GYM.address}<br />Open daily {GYM.timings}<br />
                <a href={`tel:+${GYM.phoneIntl}`}>{GYM.phoneDisplay}</a></p>
              <a className="btn ghost" target="_blank" rel="noreferrer"
                 href={`https://www.google.com/maps/search/${encodeURIComponent("FORGE FITNESS DHA Phase 3 Lahore")}`}>Open in Google Maps</a>
            </div>
          </div>
          <JoinForm plans={plans} today={todayKarachi()} />
        </section>
      </main>
      <footer><div className="wrap row">
        <span>© FORGE FITNESS · {GYM.address} · {GYM.timings}</span>
        <span style={{ marginLeft: "auto" }}><Link href="/login">Staff login</Link></span>
      </div></footer>
    </>
  );
}
