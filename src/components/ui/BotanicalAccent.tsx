export function LeafBrandMark({ className = "h-5 w-7 text-deep-sage" }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 22" fill="none" aria-hidden="true" className={className}>
      <path
        d="M18 19C18 12 22 6 30 3C29 11 24 17 18 19Z"
        fill="currentColor"
        opacity="0.85"
      />
      <path
        d="M18 19C17 13 13 8 6 6C7 13 12 18 18 19Z"
        fill="currentColor"
        opacity="0.55"
      />
      <path d="M18 19V11" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

export function BotanicalAccent({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 40" fill="none" aria-hidden="true" className={className}>
      <path
        d="M4 28C32 24 64 20 114 14"
        stroke="currentColor"
        strokeWidth="0.85"
        strokeLinecap="round"
      />
      <path
        d="M34 24C28 16 20 12 12 13C15 21 24 25 34 24Z"
        stroke="currentColor"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
      <path
        d="M64 20C60 10 53 6 45 7C47 16 55 21 64 20Z"
        stroke="currentColor"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
      <path
        d="M84 18C88 26 96 30 104 28C100 20 92 17 84 18Z"
        stroke="currentColor"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function FloralCrestMark({ className = "h-4 w-16 text-sage" }: { className?: string }) {
  return (
    <svg viewBox="0 0 72 20" fill="none" aria-hidden="true" className={className}>
      <path d="M2 10H28M44 10H70" stroke="currentColor" strokeWidth="0.75" strokeLinecap="round" />
      <path
        d="M36 4L41 10L36 16L31 10L36 4Z"
        stroke="currentColor"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
      <path
        d="M27 10C24 6.8 20.2 5.8 18 7.4C20.2 10.2 24 11 27 10Z"
        stroke="currentColor"
        strokeWidth="0.75"
        strokeLinejoin="round"
      />
      <path
        d="M45 10C48 6.8 51.8 5.8 54 7.4C51.8 10.2 48 11 45 10Z"
        stroke="currentColor"
        strokeWidth="0.75"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function WeddingRingsMark({ className = "h-5 w-8 text-sage" }: { className?: string }) {
  return (
    <svg viewBox="0 0 38 22" fill="none" aria-hidden="true" className={className}>
      <path
        d="M17.5 17.06A7 7 0 1 1 20.18 14.29"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M20.5 4.94A7 7 0 1 1 17.82 7.71"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function WeddingDivider({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`flex items-center justify-center gap-4 text-sage ${className}`}
    >
      <span className="h-px flex-1 bg-champagne/80" />
      <svg viewBox="0 0 84 22" fill="none" className="h-5 w-20 shrink-0">
        <path
          d="M2 11H24M60 11H82"
          stroke="currentColor"
          strokeWidth="0.75"
          strokeLinecap="round"
          opacity="0.7"
        />
        <circle cx="38.5" cy="11" r="5" stroke="currentColor" strokeWidth="0.8" />
        <circle cx="45.5" cy="11" r="5" stroke="currentColor" strokeWidth="0.8" />
        <path
          d="M32 11C28 7.5 23 6.5 20 8.5C23 11.5 27.5 12.2 32 11Z"
          stroke="currentColor"
          strokeWidth="0.75"
          strokeLinejoin="round"
        />
        <path
          d="M52 11C56 7.5 61 6.5 64 8.5C61 11.5 56.5 12.2 52 11Z"
          stroke="currentColor"
          strokeWidth="0.75"
          strokeLinejoin="round"
        />
      </svg>
      <span className="h-px flex-1 bg-champagne/80" />
    </div>
  );
}

export function CornerBotanical({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 180 180"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      <path
        d="M8 172C26 112 72 58 168 18"
        stroke="currentColor"
        strokeWidth="0.8"
        strokeLinecap="round"
      />
      <path
        d="M46 118C30 98 22 78 24 62C42 74 52 94 46 118Z"
        stroke="currentColor"
        strokeWidth="0.75"
        strokeLinejoin="round"
      />
      <path
        d="M66 98C88 102 108 98 122 86C100 78 80 82 66 98Z"
        stroke="currentColor"
        strokeWidth="0.75"
        strokeLinejoin="round"
      />
      <path
        d="M92 70C80 48 76 30 82 16C98 30 102 50 92 70Z"
        stroke="currentColor"
        strokeWidth="0.75"
        strokeLinejoin="round"
      />
      <path
        d="M118 46C136 52 152 50 166 40C148 32 132 34 118 46Z"
        stroke="currentColor"
        strokeWidth="0.75"
        strokeLinejoin="round"
      />
      <circle cx="146" cy="24" r="3.5" stroke="currentColor" strokeWidth="0.75" />
    </svg>
  );
}
