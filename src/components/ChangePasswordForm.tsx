"use client";
import { useActionState, useState } from "react";
import { changeMemberPassword } from "@/app/portal/actions";
import SubmitButton from "@/components/SubmitButton";

export default function ChangePasswordForm({ mustChange }: { mustChange: boolean }) {
  const [state, action] = useActionState(changeMemberPassword, null);
  const [show, setShow] = useState(false);
  const type = show ? "text" : "password";

  return (
    <form action={action} className="card" style={{ maxWidth: 520 }}>
      {mustChange && (
        <p className="notice">This is your first login with a temporary password — please change it before using your portal.</p>
      )}
      <label htmlFor="current_password">Current password</label>
      <input id="current_password" name="current_password" type={type} required autoComplete="current-password" />
      <label htmlFor="new_password">New password</label>
      <input id="new_password" name="new_password" type={type} required autoComplete="new-password" minLength={8} />
      <label htmlFor="confirm_password">Confirm new password</label>
      <input id="confirm_password" name="confirm_password" type={type} required autoComplete="new-password" minLength={8} />
      <p>
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? "Hide passwords" : "Show passwords"}
          style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", fontSize: 14, padding: "4px 0" }}
        >
          {show ? "Hide passwords" : "Show passwords"}
        </button>
      </p>
      {state && <p className={state.ok ? "success" : "error"}>{state.message}</p>}
      <SubmitButton pendingLabel="Changing password…">Change password</SubmitButton>
    </form>
  );
}
