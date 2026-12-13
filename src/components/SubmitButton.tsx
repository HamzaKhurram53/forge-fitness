"use client";
import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";

/** A submit button that disables itself while its server action is running,
 *  so a slow save cannot be clicked twice and recorded twice. */
export default function SubmitButton({
  children,
  pendingLabel = "Saving…",
  className = "btn",
  style,
  disabled = false,
}: {
  children: ReactNode;
  pendingLabel?: string;
  className?: string;
  style?: React.CSSProperties;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} style={style} disabled={pending || disabled}>
      {pending ? pendingLabel : children}
    </button>
  );
}
