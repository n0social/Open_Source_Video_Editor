/** Welcome-only mark: downward-pointing triangular facets (inverted Triforce cluster). */
export function WelcomeLogo({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 128 128"
      role="img"
      aria-label="RenderEdit Studio"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <radialGradient id="welcome-logo-halo" cx="50%" cy="42%" r="55%">
          <stop offset="0%" stopColor="#9db2bf" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#27374d" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="welcome-logo-face-a" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#b8cad4" />
          <stop offset="100%" stopColor="#526d82" />
        </linearGradient>
        <linearGradient id="welcome-logo-face-b" x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stopColor="#9db2bf" />
          <stop offset="100%" stopColor="#43596b" />
        </linearGradient>
        <linearGradient id="welcome-logo-face-c" x1="0%" y1="20%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#7a92a3" />
          <stop offset="100%" stopColor="#27374d" />
        </linearGradient>
        <linearGradient id="welcome-logo-face-d" x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#c5d4dc" />
          <stop offset="100%" stopColor="#526d82" />
        </linearGradient>
      </defs>

      <circle cx="64" cy="58" r="52" fill="url(#welcome-logo-halo)" />

      <g fill="url(#welcome-logo-face-c)" opacity="0.92">
        <path d="M64 108 L38 62 L90 62 Z" />
      </g>
      <g fill="url(#welcome-logo-face-b)" opacity="0.95">
        <path d="M42 78 L24 48 L60 48 Z" />
        <path d="M86 78 L68 48 L104 48 Z" />
      </g>
      <g fill="url(#welcome-logo-face-a)" opacity="0.98">
        <path d="M52 62 L40 38 L64 38 Z" />
        <path d="M76 62 L64 38 L88 38 Z" />
        <path d="M64 72 L50 50 L78 50 Z" />
      </g>
      <g fill="url(#welcome-logo-face-d)" opacity="1">
        <path d="M64 94 L54 74 L74 74 Z" />
        <path d="M34 58 L26 42 L42 42 Z" />
        <path d="M94 58 L86 42 L102 42 Z" />
      </g>
      <g fill="#9db2bf" opacity="0.55">
        <path d="M64 44 L58 34 L70 34 Z" />
        <path d="M48 52 L44 44 L52 44 Z" />
        <path d="M80 52 L76 44 L84 44 Z" />
      </g>
      <path
        d="M64 108 L38 62 L90 62 Z"
        fill="none"
        stroke="#9db2bf"
        strokeOpacity="0.25"
        strokeWidth="0.75"
      />
    </svg>
  );
}