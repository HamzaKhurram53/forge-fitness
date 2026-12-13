"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import Image from "next/image";

export default function Login() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError("");
    const f = new FormData(e.currentTarget);
    const db = createBrowserClient(url!, key!);
    const { error } = await db.auth.signInWithPassword({
      email: String(f.get("email")), password: String(f.get("password")),
    });
    setBusy(false);
    if (error) return setError("Wrong email or password. Use the admin account created in Supabase.");
    router.push("/admin"); router.refresh();
  }

  return (
    <main className="wrap" style={{ maxWidth: 460, paddingTop: 56 }}>
      <Image src="/logo.jpg" alt="FORGE FITNESS" width={120} height={120} style={{ borderRadius: 14 }} />
      <h1 style={{ marginTop: 18 }}>Staff login</h1>
      <p className="muted">FORGE FITNESS admin only. There is no public sign-up — accounts are created by the owner in Supabase.</p>
      {!url || !key ? (
        <p className="notice">Supabase is not connected yet, so logins cannot work. Add the Supabase
          environment variables in Vercel and redeploy — see DEPLOYMENT.md.</p>
      ) : (
        <form onSubmit={submit} className="card">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required autoComplete="username" placeholder="Admin email" />
          <label htmlFor="password">Password</label>
          <div style={{ position: "relative" }}>
            <input id="password" name="password" type={showPassword ? "text" : "password"} required autoComplete="current-password" style={{ paddingRight: 64 }} />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "var(--muted)", fontSize: 14, padding: "4px 6px" }}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          {error && <p className="error">{error}</p>}
          <button className="btn" style={{ marginTop: 16, width: "100%" }} disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        </form>
      )}
      <p className="small muted" style={{ marginTop: 16 }}><a href="/">← Back to the website</a></p>
    </main>
  );
}
