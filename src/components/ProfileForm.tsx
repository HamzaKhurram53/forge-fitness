"use client";
import { useActionState } from "react";
import { updateProfile } from "@/app/portal/profile/actions";
import SubmitButton from "@/components/SubmitButton";

export default function ProfileForm({ fullName, phone }: { fullName: string; phone: string }) {
  const [state, action] = useActionState(updateProfile, null);
  return (
    <form action={action} className="card" style={{ maxWidth: 520 }}>
      <h3 style={{ marginTop: 0 }}>My details</h3>
      <label htmlFor="full_name">Full name</label>
      <input id="full_name" name="full_name" type="text" required maxLength={80}
        defaultValue={fullName} autoComplete="name" />
      <label htmlFor="phone">Mobile / WhatsApp number</label>
      <input id="phone" name="phone" type="tel" required
        defaultValue={phone} autoComplete="tel" inputMode="tel" />
      {state && <p className={state.ok ? "success" : "error"}>{state.message}</p>}
      <p style={{ marginBottom: 0 }}>
        <SubmitButton pendingLabel="Saving…">Save profile</SubmitButton>
      </p>
    </form>
  );
}
