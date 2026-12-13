import Image from "next/image";
import Link from "next/link";

/** Public shell for the member portal. Auth is enforced per page by
 *  requireMember() in lib/portal.ts, not by this layout. */
export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <header className="wrap" style={{ display: "flex", alignItems: "center", gap: 12, paddingTop: 18 }}>
        <Image src="/logo.jpg" alt="FORGE FITNESS" width={48} height={48} style={{ borderRadius: 10 }} />
        <div>
          <strong>FORGE FITNESS</strong>
          <div className="muted small">Member portal · DHA Phase 3, Lahore</div>
        </div>
        <span style={{ flex: 1 }} />
        <Link href="/" className="muted small">Public website</Link>
      </header>
      {children}
    </div>
  );
}
