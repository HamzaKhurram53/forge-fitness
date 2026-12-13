import Link from "next/link";
import { requireMember } from "@/lib/portal";
import ChangePasswordForm from "@/components/ChangePasswordForm";

export const dynamic = "force-dynamic";

export default async function ChangePasswordPage() {
  const { member } = await requireMember(true);
  return (
    <main className="wrap" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <p className="eyebrow">Member portal</p>
      <h1 style={{ fontSize: 32 }}>Change password</h1>
      <p className="muted">For {member.full_name}. Your new password must be at least 8 characters.</p>
      <ChangePasswordForm mustChange={member.must_change_password} />
      {!member.must_change_password && (
        <p style={{ marginTop: 16 }}><Link href="/portal">← Back to your portal</Link></p>
      )}
    </main>
  );
}
