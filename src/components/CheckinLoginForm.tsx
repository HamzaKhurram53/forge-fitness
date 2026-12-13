"use client";
import { useActionState, useState } from "react";
import { signInAndCheckIn, type CheckinFormState } from "@/app/checkin/actions";
import SubmitButton from "@/components/SubmitButton";

export default function CheckinLoginForm({ token }: { token: string }) {
  const [state, action] = useActionState<CheckinFormState, FormData>(
    (prev, f) => signInAndCheckIn(token, prev, f), null,
  );
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={action} className="card" style={{ textAlign: "left" }}>
      <label htmlFor="roll_number">Roll number</label>
      <input id="roll_number" name="roll_number" required autoComplete="username"
        placeholder="Your roll number" style={{ textTransform: "uppercase" }} />
      <label htmlFor="password">Password</label>
      <div style={{ position: "relative" }}>
        <input id="password" name="password" type={showPassword ? "text" : "password"}
          required autoComplete="current-password" style={{ paddingRight: 64 }} />
        <button type="button" onClick={() => setShowPassword((v) => !v)}
          aria-label={showPassword ? "Hide password" : "Show password"}
          style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "var(--muted)", fontSize: 14, padding: "4px 6px" }}>
          {showPassword ? "Hide" : "Show"}
        </button>
      </div>
      {state && !state.ok && <p className="error" style={{ marginTop: 14 }}>{state.message}</p>}
      <SubmitButton pendingLabel="Checking in…" style={{ marginTop: 16, width: "100%" }}>
        Sign in &amp; check in
      </SubmitButton>
    </form>
  );
}
