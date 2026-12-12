export type IllustrationName = 'wallet' | 'letter' | 'mountain' | 'folder' | 'review' | 'market';

function Paper() {
  return (
    <g stroke="#204f40" strokeWidth="2">
      <path fill="#fffaf0" d="M55 12h42l10 10v56H55z" />
      <path fill="#c0ceac" d="M97 12v11h10" />
      <path d="M64 31h32M64 39h24M64 47h31M64 55h15" stroke="#89a48a" />
      <path d="M64 23h13" strokeWidth="4" stroke="#c76139" />
    </g>
  );
}

function Motif({ name }: { name: IllustrationName }) {
  switch (name) {
    case 'mountain':
      return (
        <>
          <circle fill="#e48745" cx="89" cy="32" r="21" stroke="none" />
          <path d="m11 75 43-48L92 72l24-24 31 29Z" fill="#90b098" />
          <path d="m34 49 20-22 17 20-15-7-5 6-5-4Z" fill="#fff9e9" stroke="none" />
          <path d="M13 76q28-26 65-7 20-25 36-16l-16 9 27 1 22 14Z" fill="#28614e" />
          <path d="M30 22q6 0 9 5 2-6 9-7m63 8q6 0 9 5 2-6 9-7" />
          <path d="m108 75 8-13-5 1 8-12h-4l8-16 8 16h-4l8 12-5-1 8 13Z" fill="#123e34" />
        </>
      );
    case 'wallet':
      return (
        <>
          <path d="m33 41 64-27 11 41-73 16Z" fill="#773d2a" />
          <g transform="rotate(-13 76 45)">
            <path d="M44 20h62v36H44Z" fill="#9eb99b" />
            <path d="M50 26h50v24H50Z" stroke="#547c63" />
            <circle cx="75" cy="38" r="11" fill="#e4eed1" />
          </g>
          <rect x="30" y="39" width="88" height="43" rx="8" fill="#d77743" />
          <path d="M38 45h71v31H38Z" stroke="#f9d89c" strokeDasharray="2 4" />
          <path d="M121 50H99a10 10 0 0 0 0 20h22Z" fill="#804934" />
          <circle cx="100" cy="60" r="4" fill="#f9cf66" />
          <circle cx="129" cy="73" r="11" fill="#ebaf42" />
          <circle cx="129" cy="73" r="6" stroke="#fcda8f" />
        </>
      );
    case 'market':
      return (
        <>
          <path d="M34 39h92v43H34Z" fill="#f6dda5" />
          <path d="M45 48h38v24H45Z" fill="#9ec0ab" />
          <path d="M92 48h23v34H92Z" fill="#2e6452" />
          <path d="M47 19h66l21 20H26Z" fill="#ce613b" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <path
              key={i}
              d={`M${26 + i * 18} 39v1a9 8 0 0 0 18 0v-1l${-7 * i + 10} -20h-11Z`}
              fill={i % 2 ? '#fff6de' : '#d17448'}
            />
          ))}
          <path d="M64 49v22M43 73h42" />
          <path d="M98 61v5" stroke="#edc469" />
        </>
      );
    case 'review':
      return (
        <>
          <g transform="rotate(-9 67 50) translate(-12 2)">
            <Paper />
          </g>
          <path d="m109 64 21 18" strokeWidth="10" />
          <path d="m109 64 21 18" stroke="#d87943" strokeWidth="6" />
          <circle cx="95" cy="51" r="23" fill="#326b53" />
          <circle cx="95" cy="51" r="18" fill="#e1ecdb" />
          <path d="m85 51 7 7 13-15" strokeWidth="3" />
        </>
      );
    case 'letter':
      return (
        <>
          <path d="M32 39 80 8l48 31v43H32Z" fill="#b75b34" />
          <Paper />
          <path d="M32 39 80 68l48-29v43H32Z" fill="#f0bd77" />
          <path d="M33 81 80 52l47 29Z" fill="#f6cf8f" />
          <circle cx="80" cy="57" r="8" fill="#ce613b" />
        </>
      );
    case 'folder':
      return (
        <>
          <path d="M31 77 22 28h34l9 7h52l9 42Z" fill="#bd6c42" />
          <g transform="rotate(7 81 47)">
            <Paper />
          </g>
          <path d="M32 81 41 43h95l-10 38Z" fill="#e6b35e" />
          <path d="M49 54h32v12H49Z" fill="#fff5de" />
          <path d="M56 60h17" />
        </>
      );
  }
}

export function Illustration({ name, className }: { name: IllustrationName; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 160 98"
      fill="none"
      stroke="#204f40"
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
      className={className}
    >
      <ellipse cx="80" cy="83" rx="68" ry="5" fill="#163e34" opacity=".09" stroke="none" />
      <path
        fill="#e8edde"
        stroke="none"
        d="M15 73C-1 46 34 42 40 28S76-3 103 17s32 6 43 32-15 33-39 33H44Q21 82 15 73"
      />
      <Motif name={name} />
      <path d="M8 52h8m-4-4v8m119-35h10m-5-5v10" stroke="#bc8434" />
    </svg>
  );
}
