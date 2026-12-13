"use client";
import { useActionState, useState } from "react";
import { resendPortalWelcome, setPortalPassword } from "@/app/admin/actions";
import SubmitButton from "@/components/SubmitButton";
import { formatRoll } from "@/lib/roll";

/** Admin-only form to set or reset a member's portal password. The
 *  password is sent to the server action only — it is never displayed,
 *  logged, or returned to the page. */
export default function PortalPasswordForm({
  memberId, rollNumber, hasPortalLogin,
}: {
  memberId: string; rollNumber: string; hasPortalLogin: boolean;
}) {
  const [state, action] = useActionState(setPortalPassword.bind(null, memberId), null);
  const [emailState, emailAction] = useActionState(resendPortalWelcome.bind(null, memberId), null);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="card" style={{ marginTop: 18, maxWidth: 680 }}>
      <h3>Portal login</h3>
      <p className="muted small">
        Roll number <strong>{formatRoll(rollNumber)}</strong> · Portal login {hasPortalLogin ? "is set up" : "is not set up yet"}.
        New members are emailed their roll number and the temporary password <strong>12345678</strong> automatically when they join.
        Members sign in at <strong>/portal/login</strong> and must change the temporary password on first login.
        Use this form to set or reset a member&apos;s password if they lose it.
      </p>
      <form action={action}>
        <label htmlFor="portal_password">Temporary portal password (min 8 characters)</label>
        <div style={{ position: "relative" }}>
          <input
            id="portal_password" name="password" type={showPassword ? "text" : "password"}
            required minLength={8} autoComplete="new-password" placeholder="Set at the gym, give it to the member"
            style={{ paddingRight: 64 }}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "var(--muted)", fontSize: 14, padding: "4px 6px" }}
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>
        {state && <p className={state.ok ? "success" : "error"}>{state.message}</p>}
        <SubmitButton pendingLabel="Setting password…" style={{ marginTop: 14 }}>
          {hasPortalLogin ? "Reset portal password" : "Set portal password"}
        </SubmitButton>
      </form>
      <form action={emailAction} style={{ marginTop: 12 }}>
        {emailState && <p className={emailState.ok ? "success" : "error"}>{emailState.message}</p>}
        <SubmitButton className="btn ghost" pendingLabel="Sending email…">
          Email portal login to member
        </SubmitButton>
        {hasPortalLogin ? (
          <p className="muted small" style={{ marginTop: 8 }}>
            Sends the roll number and temporary password 12345678 to the member&apos;s email — and <strong>resets their password to 12345678</strong>.
            Their current password will stop working, and they must change it on next login.
            Only use this if they have lost their password — not for a member who knows theirs.
          </p>
        ) : (
          <p className="muted small" style={{ marginTop: 8 }}>Sends the roll number and temporary password 12345678 to the member&apos;s email. Use it for members who joined before automatic emails, or to resend.</p>
        )}
      </form>
    </div>
  );
}
