import type { Metadata, Viewport } from "next";
import "./globals.css";

// Explicit device-width viewport so phones/tablets lay out at their real
// CSS width (Next's default does this too; stated here so it can't drift).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "FORGE FITNESS — Strength & Conditioning | DHA Phase 3, Lahore",
  description: "FORGE FITNESS gym in DHA Phase 3, Lahore. Open 10 AM – 11 PM. Monthly PKR 7,000, personal training, strength & conditioning.",
  icons: { icon: "/logo.jpg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
