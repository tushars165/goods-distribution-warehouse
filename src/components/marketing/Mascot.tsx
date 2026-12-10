/** "Pip" the PickFlow carton: an original mascot holding a barcode scanner. */
export default function Mascot({ className = '', size = 320 }: { className?: string; size?: number }) {
  return (
    <svg className={`mascot ${className}`} width={size} height={size} viewBox="0 0 320 320" role="img" aria-label="PickFlow mascot: a smiling carton holding a barcode scanner">
      {/* shadow */}
      <ellipse cx="160" cy="296" rx="96" ry="12" fill="#2a1a0a" opacity=".85" />
      {/* legs */}
      <rect x="118" y="252" width="18" height="40" rx="9" fill="#2a1a0a" />
      <rect x="184" y="252" width="18" height="40" rx="9" fill="#2a1a0a" />
      <ellipse cx="124" cy="292" rx="18" ry="8" fill="#2a1a0a" />
      <ellipse cx="196" cy="292" rx="18" ry="8" fill="#2a1a0a" />
      {/* waving arm */}
      <g className="mascot-wave">
        <path d="M86 150 C 56 140, 44 110, 52 84" stroke="#2a1a0a" strokeWidth="16" fill="none" strokeLinecap="round" />
        <path d="M86 150 C 56 140, 44 110, 52 84" stroke="#f2c38b" strokeWidth="9" fill="none" strokeLinecap="round" />
        <circle cx="52" cy="78" r="15" fill="#f2c38b" stroke="#2a1a0a" strokeWidth="5" />
      </g>
      {/* scanner arm */}
      <path d="M236 168 C 262 176, 276 196, 272 220" stroke="#2a1a0a" strokeWidth="16" fill="none" strokeLinecap="round" />
      <path d="M236 168 C 262 176, 276 196, 272 220" stroke="#f2c38b" strokeWidth="9" fill="none" strokeLinecap="round" />
      <g transform="rotate(-18 284 232)">
        <rect x="262" y="214" width="52" height="30" rx="8" fill="#3b3f46" stroke="#2a1a0a" strokeWidth="5" />
        <rect x="270" y="240" width="16" height="28" rx="5" fill="#3b3f46" stroke="#2a1a0a" strokeWidth="5" />
        <rect x="306" y="220" width="6" height="18" rx="3" fill="#ff5a3c" />
      </g>
      <circle cx="270" cy="226" r="14" fill="#f2c38b" stroke="#2a1a0a" strokeWidth="5" />
      {/* box body */}
      <path d="M78 116 L 160 92 L 242 116 L 242 252 L 160 270 L 78 252 Z" fill="#e3a865" stroke="#2a1a0a" strokeWidth="7" strokeLinejoin="round" />
      <path d="M160 92 L 160 270" stroke="#c98a45" strokeWidth="5" />
      {/* lid flaps */}
      <path d="M78 116 L 112 82 L 192 64 L 160 92 Z" fill="#f2c38b" stroke="#2a1a0a" strokeWidth="7" strokeLinejoin="round" />
      <path d="M242 116 L 224 76 L 192 64 L 160 92 Z" fill="#eab578" stroke="#2a1a0a" strokeWidth="7" strokeLinejoin="round" />
      {/* tape */}
      <path d="M112 120 L 160 106 L 208 120" stroke="#c98a45" strokeWidth="10" fill="none" opacity=".55" />
      {/* sprout */}
      <path d="M176 66 C 176 46, 182 34, 190 26" stroke="#2f9e44" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M188 30 C 206 14, 228 18, 232 30 C 216 40, 198 40, 188 30 Z" fill="#51cf66" stroke="#2a1a0a" strokeWidth="4" />
      <path d="M184 40 C 170 22, 150 24, 146 34 C 160 44, 176 46, 184 40 Z" fill="#40c057" stroke="#2a1a0a" strokeWidth="4" />
      {/* face screen */}
      <rect x="104" y="140" width="112" height="78" rx="26" fill="#fff8ec" stroke="#2a1a0a" strokeWidth="6" />
      <g className="mascot-eyes">
        <ellipse cx="138" cy="172" rx="8" ry="10" fill="#2a1a0a" />
        <ellipse cx="182" cy="172" rx="8" ry="10" fill="#2a1a0a" />
        <circle cx="141" cy="168" r="3" fill="#fff" />
        <circle cx="185" cy="168" r="3" fill="#fff" />
      </g>
      <path d="M144 194 Q 160 208 176 194" stroke="#2a1a0a" strokeWidth="6" fill="none" strokeLinecap="round" />
      <ellipse cx="124" cy="196" rx="8" ry="5" fill="#ff8a65" opacity=".7" />
      <ellipse cx="196" cy="196" rx="8" ry="5" fill="#ff8a65" opacity=".7" />
      {/* label */}
      <rect x="120" y="230" width="80" height="18" rx="5" fill="#fff8ec" stroke="#2a1a0a" strokeWidth="4" />
      {[126, 132, 136, 142, 148, 152, 158, 164, 168, 174, 180, 186, 190].map((x, i) => (
        <rect key={x} x={x} y="234" width={i % 3 === 0 ? 3 : 2} height="10" fill="#2a1a0a" />
      ))}
    </svg>
  );
}
