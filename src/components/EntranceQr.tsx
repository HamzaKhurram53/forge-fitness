import { encodeQr } from "@/lib/qrcode";

/**
 * Entrance QR code as inline SVG, generated locally by src/lib/qrcode.ts
 * (no CDN script, no npm dependency). Server-rendered, so the QR is in
 * the page HTML immediately and prints sharp at any poster size. The URL
 * stays as text underneath as a fallback.
 */
export default function EntranceQr({ url }: { url: string }) {
  const { size, modules } = encodeQr(url);
  const quiet = 4; // quiet zone width in modules
  const total = size + quiet * 2;
  let path = "";
  modules.forEach((row, y) => {
    row.forEach((dark, x) => {
      if (dark) path += `M${x} ${y}h1v1h-1z`;
    });
  });

  return (
    <div style={{ textAlign: "center" }}>
      <div className="entrance-qr" style={{
        display: "inline-block", background: "#fff", padding: 16, borderRadius: 14,
        lineHeight: 0, boxShadow: "0 0 0 1px var(--line-bright), 0 14px 36px rgba(0,0,0,.45)",
      }}>
        <svg
          viewBox={`${-quiet} ${-quiet} ${total} ${total}`}
          width={320}
          height={320}
          style={{ width: "min(320px, 72vw)", height: "auto", display: "block" }}
          role="img"
          aria-label="Entrance check-in QR code"
          shapeRendering="crispEdges"
        >
          <rect x={-quiet} y={-quiet} width={total} height={total} fill="#ffffff" />
          <path d={path} fill="#000000" />
        </svg>
      </div>
      <p className="mono small" style={{ marginTop: 12, wordBreak: "break-all" }}>{url}</p>
    </div>
  );
}
