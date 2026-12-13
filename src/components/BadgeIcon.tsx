/**
 * Small stroke icons for member badges (24×24, currentColor).
 * Emoji-free, matching the HUD line style of the exercise demos.
 */
const PATHS: Record<string, React.ReactNode> = {
  "first-step": (
    <>
      <path d="M6 21V4" />
      <path d="M6 5h11l-2.5 3.5L17 12H6" />
    </>
  ),
  "on-fire": (
    <path d="M12 3c1 3-1.5 4.5-2.8 6C8 10.6 7 12 7 14a5 5 0 0 0 10 0c0-1.8-.8-3.2-1.8-4.6-.4 1-1 1.7-2 2.1.3-2.7-.2-5.9-1.2-8.5Z" />
  ),
  "week-warrior": (
    <>
      <path d="M12 3l7 2.5V11c0 4.8-3 8.2-7 10-4-1.8-7-5.2-7-10V5.5Z" />
      <path d="M9 11.5l2 2 4-4.5" />
    </>
  ),
  "iron-will": (
    <>
      <path d="M3 9h13l5-2.5c.6 2.8-.8 5-3.6 5.5H13v3h3v3H8v-3h3v-3H6.5C4.6 12 3.4 10.7 3 9Z" />
    </>
  ),
  unstoppable: <path d="M13 2 5 13.5h5L9.5 22 19 10h-5.5Z" />,
  regular: (
    <>
      <rect x="4" y="5.5" width="16" height="15" rx="2" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
      <path d="M9 15.5l2 2 4-4.5" />
    </>
  ),
  machine: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" />
    </>
  ),
  "century-club": (
    <>
      <path d="M7 4h10v5a5 5 0 0 1-10 0Z" />
      <path d="M7 5H4.5a2.5 2.5 0 0 0 2.7 4.4M17 5h2.5a2.5 2.5 0 0 1-2.7 4.4" />
      <path d="M12 14v3M8.5 20.5h7M10 17h4l.6 3.5H9.4Z" />
    </>
  ),
  "morning-grinder": (
    <>
      <path d="M6 18a6 6 0 0 1 12 0" />
      <path d="M12 6V3.5M5.6 8.6 3.8 6.8M18.4 8.6l1.8-1.8" />
      <path d="M3 18h18M6 21.5h12" />
    </>
  ),
  "night-owl": <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z" />,
  loyal: (
    <>
      <circle cx="12" cy="10" r="5.5" />
      <path d="M12 7.2l.9 1.9 2.1.3-1.5 1.5.35 2.1L12 12l-1.85 1 .35-2.1L9 9.4l2.1-.3Z" />
      <path d="M8.8 14.8 7 21l5-2.4L17 21l-1.8-6.2" />
    </>
  ),
  "forge-veteran": (
    <path d="M4 18.5 3 8l5.5 4L12 5.5 15.5 12 21 8l-1 10.5Z M4.5 21h15" />
  ),
  "pt-pro": (
    <>
      <path d="M7 8v8M17 8v8M4 10v4M20 10v4M7 12h10" />
    </>
  ),
};

export default function BadgeIcon({
  id, size = 26,
}: {
  id: string;
  size?: number;
}) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true" focusable="false"
    >
      {PATHS[id] ?? PATHS.loyal}
    </svg>
  );
}
