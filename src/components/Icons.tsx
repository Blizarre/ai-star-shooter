import type { WeaponId } from '../game/types';

export function ScrapGearIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M10 2h4l1 3 3 1 2-2 2 2-2 2 1 3 3 1v4l-3 1-1 3 2 2-2 2-2-2-3 1-1 3h-4l-1-3-3-1-2 2-2-2 2-2-1-3-3-1v-4l3-1 1-3-2-2 2-2 2 2 3-1 1-3z"
        fill="#FBBF24"
        stroke="#1C1003"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="4" fill="#1C1003" />
      <circle cx="11.5" cy="11.5" r="2" fill="#FEF08A" />
    </svg>
  );
}

export function ArcadeCoinIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" fill="#F59E0B" stroke="#1C1003" strokeWidth="2.2" />
      <circle cx="12" cy="12" r="6.8" fill="#FDE047" stroke="#B45309" strokeWidth="1.4" />
      <rect x="10.8" y="7.5" width="2.4" height="9" rx="0.8" fill="#92400E" />
      <rect x="9.6" y="8.4" width="1.2" height="2" fill="#FEF9C3" />
    </svg>
  );
}

export function ShieldSocketIcon({
  filled,
  className = 'w-5 h-5',
}: {
  filled: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon
        points="12,2 21,6.5 21,14.5 12,22 3,14.5 3,6.5"
        fill={filled ? '#0EA5E9' : '#0F172A'}
        stroke="#040814"
        strokeWidth="2.2"
      />
      {filled ? (
        <polygon points="12,5 18,8 18,13.5 12,18.5 6,13.5 6,8" fill="#38BDF8" />
      ) : (
        <polygon
          points="12,5.5 17.5,8.3 17.5,13.3 12,18 6.5,13.3 6.5,8.3"
          fill="none"
          stroke="#334155"
          strokeWidth="1.5"
        />
      )}
      {filled && <rect x="8" y="7" width="4" height="2" fill="#E0F2FE" />}
    </svg>
  );
}

export function HullCoreIcon({
  filled,
  className = 'w-5 h-5',
}: {
  filled: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 21s-8-4.8-9-10.2C2.3 7.2 5 4 8.2 4c1.8 0 3.1 1 3.8 2.2C12.7 5 14 4 15.8 4 19 4 21.7 7.2 21 10.8 20 16.2 12 21 12 21z"
        fill={filled ? '#F43F5E' : '#0F172A'}
        stroke="#040814"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {filled ? (
        <rect x="6.5" y="7.5" width="3.5" height="2.2" rx="1" fill="#FDA4AF" />
      ) : (
        <path
          d="M8.5 7.5c-1.5 0-2.5 1.2-2.2 2.8"
          stroke="#334155"
          strokeWidth="1.6"
          fill="none"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export function EmpBombIcon({
  filled,
  className = 'w-5 h-5',
}: {
  filled: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle
        cx="12"
        cy="13"
        r="8"
        fill={filled ? '#0284C7' : '#0F172A'}
        stroke="#040814"
        strokeWidth="2.2"
      />
      <rect x="9.5" y="3" width="5" height="3.5" fill={filled ? '#FBBF24' : '#334155'} stroke="#040814" strokeWidth="1.5" />
      {filled ? (
        <>
          <circle cx="12" cy="13" r="4" fill="#38BDF8" />
          <circle cx="10.5" cy="11.5" r="1.6" fill="#E0F2FE" />
        </>
      ) : (
        <circle cx="12" cy="13" r="3.5" fill="none" stroke="#334155" strokeWidth="1.4" />
      )}
    </svg>
  );
}

export function WeaponGlyph({
  weapon,
  className = 'w-5 h-5',
}: {
  weapon: WeaponId;
  className?: string;
}) {
  if (weapon === 'vulcan') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M12 3l2.5 14h-5L12 3z" fill="#FACC15" stroke="#090D1C" strokeWidth="1.5" />
        <path d="M5 7l4.5 12-3 1L5 7z" fill="#F59E0B" stroke="#090D1C" strokeWidth="1.5" />
        <path d="M19 7l-1.5 13-3-1L19 7z" fill="#F59E0B" stroke="#090D1C" strokeWidth="1.5" />
      </svg>
    );
  }
  if (weapon === 'plasma') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <rect x="6" y="3" width="4" height="18" fill="#38BDF8" stroke="#090D1C" strokeWidth="1.5" />
        <rect x="14" y="3" width="4" height="18" fill="#38BDF8" stroke="#090D1C" strokeWidth="1.5" />
        <rect x="7.3" y="4" width="1.4" height="16" fill="#E0F2FE" />
        <rect x="15.3" y="4" width="1.4" height="16" fill="#E0F2FE" />
      </svg>
    );
  }
  if (weapon === 'wave') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M4 17c3-5 13-5 16 0" fill="none" stroke="#E879F9" strokeWidth="3" strokeLinecap="round" />
        <path d="M6 12c2.5-4 9.5-4 12 0" fill="none" stroke="#F0ABFC" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M8.5 7.5c1.8-2.5 5.2-2.5 7 0" fill="none" stroke="#FDF4FF" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M12 3l4 6v7l-4 3-4-3V9l4-6z" fill="#84CC16" stroke="#090D1C" strokeWidth="1.8" />
      <rect x="10.5" y="8" width="3" height="5" fill="#ECFCCB" />
      <path d="M8 15l-3 4h4M16 15l3 4h-4" fill="#FACC15" stroke="#090D1C" strokeWidth="1.2" />
    </svg>
  );
}

export function StarXTitleEmblem() {
  return (
    <svg
      viewBox="0 0 560 156"
      className="w-full max-w-[460px] h-auto drop-shadow-[0_6px_0_rgba(4,7,20,0.95)]"
      role="img"
      aria-label="STAR-X 7"
    >
      <defs>
        <linearGradient id="hullGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="52%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
        <linearGradient id="wingCyan" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#0284C7" />
          <stop offset="50%" stopColor="#22D3EE" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
      </defs>

      {/* Winged 16-bit Arcade Crest */}
      <polygon
        points="20,66 130,36 280,20 430,36 540,66 495,92 415,82 280,104 145,82 65,92"
        fill="#0B132B"
        stroke="#22D3EE"
        strokeWidth="4"
      />
      <polygon
        points="42,68 134,44 280,30 426,44 518,68 486,84 412,74 280,94 148,74 74,84"
        fill="url(#wingCyan)"
        opacity="0.22"
      />
      {/* Top Wing Stripes */}
      <rect x="195" y="12" width="170" height="8" fill="#FBBF24" stroke="#060917" strokeWidth="2.5" />
      <polygon points="280,4 294,20 266,20" fill="#E0F2FE" stroke="#060917" strokeWidth="2" />

      {/* Main Title Wordmark */}
      <text
        x="280"
        y="94"
        textAnchor="middle"
        fontFamily="'Press Start 2P', monospace"
        fontSize="46"
        fontWeight="700"
        fill="url(#hullGold)"
        stroke="#070B19"
        strokeWidth="10"
        paintOrder="stroke fill"
        letterSpacing="2"
      >
        STAR-X 7
      </text>

      {/* Crisp Subtitle Ribbon */}
      <rect x="74" y="114" width="412" height="28" fill="#0B132B" stroke="#FBBF24" strokeWidth="2.5" />
      <text
        x="280"
        y="133"
        textAnchor="middle"
        fontFamily="'Chakra Petch', sans-serif"
        fontSize="12"
        fontWeight="700"
        fill="#E0F2FE"
        letterSpacing="2.5"
      >
        JUNGLE · SEA · ASTEROID · SPACE
      </text>
    </svg>
  );
}
