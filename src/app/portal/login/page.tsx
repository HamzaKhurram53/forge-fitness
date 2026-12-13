"use client";
import { useActionState, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { signInPortal } from "../actions";
import SubmitButton from "@/components/SubmitButton";

export default function PortalLogin() {
  const [state, action] = useActionState(signInPortal, null);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <main className="wrap" style={{ maxWidth: 460, paddingTop: 56 }}>
      <Image src="/logo.jpg" alt="FORGE FITNESS" width={120} height={120} style={{ borderRadius: 14 }} />
      <h1 style={{ marginTop: 18 }}>Member portal</h1>
      <p className="muted">Sign in with your roll number and password. If you do not have a portal login yet, ask at reception — they will set one up for you.</p>
      <form action={action} className="card">
        <label htmlFor="roll_number">Roll number</label>
        <input id="roll_number" name="roll_number" required autoComplete="username" placeholder="Your roll number" style={{ textTransform: "uppercase" }} />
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
        {state && !state.ok && <p className="error">{state.message}</p>}
        <SubmitButton pendingLabel="Signing in…" style={{ marginTop: 16, width: "100%" }}>Sign in</SubmitButton>
      </form>
      <p className="small muted" style={{ marginTop: 16 }}>
        <Link href="/">← Back to the website</Link>
        {" · "}
        <Link href="/login">Staff login</Link>
      </p>
    </main>
  );
}
