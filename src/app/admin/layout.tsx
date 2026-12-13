import Image from "next/image";
import Link from "next/link";
import { getStaff } from "@/lib/auth";
import { supabaseConfigured } from "@/lib/supabase";
import { signOut } from "./actions";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!supabaseConfigured()) {
    return (
      <main className="wrap" style={{ maxWidth: 680, paddingTop: 56 }}>
        <Image src="/logo.jpg" alt="FORGE FITNESS" width={110} height={110} style={{ borderRadius: 14 }} />
        <h1 style={{ marginTop: 18 }}>Admin not connected yet</h1>
        <p className="notice">The website is built, but Supabase environment variables are missing, so
          there is no database or login yet. Follow <strong>DEPLOYMENT.md</strong>: create the free Supabase
          project, run the SQL migration, create Hamza&apos;s admin user, paste the keys into Vercel, redeploy.</p>
        <p><Link href="/">← Back to the public website</Link></p>
      </main>
    );
  }
  const staff = await getStaff();
  const admin = staff?.profile.role === "admin";
  return (
    <div className="adminshell">
      <aside className="side">
        <Image src="/logo.jpg" alt="FORGE FITNESS" width={72} height={72} style={{ borderRadius: 12 }} />
        <p><strong>FORGE FITNESS</strong><br />
          <span className="muted small">{staff ? `${staff.profile.full_name || staff.profile.email} · ${staff.profile.role}` : "Staff"}</span></p>
        <nav>
          <Link href="/admin">Dashboard</Link>
          <Link href="/admin/members">Members</Link>
          <Link href="/admin/attendance">Attendance</Link>
          {admin && <Link href="/admin/announcements">Announcements</Link>}
          {admin && <Link href="/admin/retention">AI Retention</Link>}
          {admin && <Link href="/admin/expenses">Expenses &amp; profit/loss</Link>}
          <Link href="/admin/reports">Reports</Link>
          {admin && <Link href="/admin/settings">Settings</Link>}
          <Link href="/">Public website</Link>
        </nav>
        {staff && <form action={signOut} style={{ marginTop: 18 }}><button className="btn ghost">Sign out</button></form>}
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}
