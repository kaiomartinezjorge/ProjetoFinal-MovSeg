import Link from "next/link";

export function MovSegBrand({ className }: { className?: string }) {
  return (
    <Link href="/" className={`movseg-brand ${className ?? ""}`} aria-label="MovSeg, início">
      <svg viewBox="0 0 144 96" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <g strokeWidth="15">
          <path d="M108 17v26" stroke="#0d4058" />
          <path d="M34 43 55 17l21 26" stroke="#0e4b66" />
          <path d="M76 43l32-26" stroke="#11acc2" />
        </g>
        <g strokeWidth="4.5" stroke="currentColor">
          <path d="M13 80v-9a6.5 6.5 0 0 1 13 0v9m0-9a6.5 6.5 0 0 1 13 0v9" />
          <circle cx="52" cy="72.5" r="8" />
          <path d="m64 65 7.5 15L79 65" />
          <path d="M93 66c-4-3-11-2-11 2 0 5 12 2 12 8 0 5-8 6-13 3" stroke="#11acc2" />
          <path d="M98 72.5h16a8 8 0 1 0-8 8c3 0 5-1 6-2.5" stroke="#11acc2" />
          <path d="M133 65v15c0 8-9 10-14 5m14-12.5a8 8 0 1 1-16 0 8 8 0 1 1 16 0" stroke="#11acc2" />
        </g>
      </svg>
    </Link>
  );
}
