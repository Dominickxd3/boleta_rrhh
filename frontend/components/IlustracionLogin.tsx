// Ilustración animada del login: una persona en su escritorio revisando su
// boleta de pago en el monitor, con la firma dibujándose y los avisos del
// proceso (correo, firmada, PDF protegido) flotando alrededor.
// Las animaciones viven en globals.css (clases login-*).

const NAVY = "#1e2a55";
const ROJO = "#d7262e";
const AZUL = "#2563eb";
const PIEL = "#f2c6a0";

export default function IlustracionLogin({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 560 440"
      className={className}
      role="img"
      aria-label="Persona revisando y firmando su boleta de pago en la computadora"
    >
      {/* Fondo: manchas suaves */}
      <circle cx="420" cy="120" r="110" fill="#e0e7ff" opacity="0.7" />
      <circle cx="120" cy="330" r="80" fill="#fee2e2" opacity="0.6" />

      {/* Piso */}
      <ellipse cx="290" cy="402" rx="240" ry="14" fill="#c7d2fe" opacity="0.55" />

      {/* Planta */}
      <g className="login-planta">
        <path d="M478 340 C455 300 452 262 470 236 C482 270 488 300 478 340Z" fill="#34d399" />
        <path d="M486 342 C500 300 522 280 540 276 C532 306 512 330 486 342Z" fill="#10b981" />
        <path d="M480 342 C462 320 440 312 424 314 C438 332 458 342 480 342Z" fill="#6ee7b7" />
      </g>
      <path d="M458 340 H508 L500 398 H466Z" fill={NAVY} />

      {/* Escritorio */}
      <rect x="150" y="262" width="320" height="12" rx="4" fill="#a5b4fc" />
      <rect x="172" y="274" width="8" height="124" fill="#818cf8" />
      <rect x="440" y="274" width="8" height="124" fill="#818cf8" />
      <path d="M176 300 L240 398" stroke="#818cf8" strokeWidth="6" strokeLinecap="round" />
      <path d="M444 300 L380 398" stroke="#818cf8" strokeWidth="6" strokeLinecap="round" />

      {/* Carpetas y taza */}
      <rect x="402" y="200" width="12" height="62" rx="2" fill="#facc15" />
      <rect x="416" y="196" width="12" height="66" rx="2" fill={AZUL} />
      <rect x="430" y="204" width="12" height="58" rx="2" fill="#22c55e" />
      <rect x="376" y="242" width="18" height="20" rx="3" fill={ROJO} />
      <path d="M394 247 a6 6 0 0 1 0 10" stroke={ROJO} strokeWidth="3" fill="none" />
      <g className="login-vapor" stroke="#cbd5e1" strokeWidth="2" fill="none" strokeLinecap="round">
        <path d="M381 236 c-3 -5 3 -7 0 -12" />
        <path d="M388 236 c-3 -5 3 -7 0 -12" />
      </g>

      {/* Monitor */}
      <rect x="226" y="92" width="168" height="124" rx="10" fill={NAVY} />
      <rect x="234" y="100" width="152" height="104" rx="5" fill="#ffffff" />
      <rect x="300" y="216" width="20" height="30" fill={NAVY} />
      <rect x="282" y="244" width="56" height="8" rx="4" fill={NAVY} />

      {/* Boleta en pantalla */}
      <g>
        <rect x="262" y="106" width="96" height="92" rx="4" fill="#f8fafc" stroke="#e2e8f0" />
        <rect x="262" y="106" width="96" height="12" rx="4" fill={ROJO} />
        <rect x="270" y="110" width="40" height="4" rx="2" fill="#ffffff" />
        <rect x="270" y="124" width="54" height="4" rx="2" fill="#94a3b8" />
        <rect x="270" y="132" width="36" height="3" rx="1.5" fill="#cbd5e1" />
        <rect x="270" y="142" width="34" height="3" rx="1.5" fill="#cbd5e1" />
        <rect x="330" y="142" width="20" height="3" rx="1.5" fill="#94a3b8" />
        <rect x="270" y="149" width="40" height="3" rx="1.5" fill="#cbd5e1" />
        <rect x="330" y="149" width="20" height="3" rx="1.5" fill="#94a3b8" />
        <rect x="270" y="156" width="28" height="3" rx="1.5" fill="#cbd5e1" />
        <rect x="330" y="156" width="20" height="3" rx="1.5" fill="#94a3b8" />
        <rect x="270" y="164" width="80" height="1" fill="#e2e8f0" />
        <rect x="270" y="168" width="30" height="4" rx="2" fill={NAVY} />
        <rect x="322" y="168" width="28" height="4" rx="2" fill="#16a34a" />
        {/* Firma que se dibuja */}
        <path
          className="login-firma"
          d="M276 188 c6 -10 10 -10 9 -2 c-1 7 5 -8 10 -6 c4 2 -2 8 3 7 c5 -1 7 -8 11 -7 c3 1 0 6 5 5 c4 -1 8 -4 14 -4"
          fill="none"
          stroke={AZUL}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="274" y="191" width="56" height="1" fill="#cbd5e1" />
      </g>

      {/* Teclado */}
      <rect x="262" y="254" width="96" height="6" rx="3" fill="#e2e8f0" />

      {/* Silla */}
      <rect x="92" y="236" width="14" height="70" rx="6" fill="#c4b5fd" />
      <rect x="96" y="296" width="82" height="12" rx="6" fill="#a78bfa" />
      <rect x="132" y="308" width="8" height="64" fill="#8b5cf6" />
      <path d="M108 384 L136 370 L164 384" stroke="#8b5cf6" strokeWidth="6" fill="none" strokeLinecap="round" />

      {/* Persona */}
      <g>
        {/* Piernas */}
        <path d="M120 294 H206 a10 10 0 0 1 10 10 V370" stroke={NAVY} strokeWidth="22" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M204 384 h26" stroke="#0f172a" strokeWidth="10" strokeLinecap="round" />
        {/* Torso */}
        <path d="M108 300 C104 250 112 212 140 196 C162 186 178 200 180 222 L184 296 Z" fill={AZUL} />
        {/* Brazo hacia el teclado */}
        <g className="login-brazo">
          <path d="M150 214 C170 236 204 250 254 254" stroke={AZUL} strokeWidth="16" fill="none" strokeLinecap="round" />
          <circle cx="258" cy="254" r="7" fill={PIEL} />
        </g>
        {/* Cuello y cabeza */}
        <rect x="140" y="178" width="14" height="20" rx="6" fill={PIEL} />
        <g className="login-cabeza">
          <circle cx="150" cy="160" r="22" fill={PIEL} />
          <path d="M128 162 C122 134 146 122 166 130 C180 136 178 150 172 156 C164 146 150 146 140 152 C136 164 134 176 128 186 Z" fill="#1f2937" />
          <circle cx="166" cy="162" r="2" fill="#1f2937" />
        </g>
      </g>

      {/* Avisos flotantes */}
      <g className="login-flota login-flota-1">
        <circle cx="236" cy="54" r="20" fill="#ffffff" stroke="#fecaca" strokeWidth="2" />
        <rect x="225" y="46" width="22" height="16" rx="3" fill="none" stroke={ROJO} strokeWidth="2.4" />
        <path d="M225.5 47.5 L236 55 L246.5 47.5" fill="none" stroke={ROJO} strokeWidth="2.4" strokeLinejoin="round" />
      </g>
      <g className="login-flota login-flota-2">
        <circle cx="310" cy="36" r="18" fill="#22c55e" />
        <path d="M301 36 l6 6 l11 -12" fill="none" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <g className="login-flota login-flota-3">
        <circle cx="384" cy="60" r="18" fill="#ffffff" stroke="#c7d2fe" strokeWidth="2" />
        <rect x="376" y="58" width="16" height="12" rx="2.5" fill={NAVY} />
        <path d="M379 58 v-4 a5 5 0 0 1 10 0 v4" fill="none" stroke={NAVY} strokeWidth="2.4" />
      </g>
      <g className="login-chispas" fill="#a5b4fc">
        <circle cx="270" cy="62" r="3" />
        <circle cx="350" cy="44" r="2.5" />
        <circle cx="352" cy="78" r="2" />
        <circle cx="206" cy="80" r="2.5" />
      </g>

      {/* Hoja de boleta que sale volando hacia el correo */}
      <g className="login-hoja">
        <rect x="190" y="100" width="30" height="38" rx="3" fill="#ffffff" stroke="#e2e8f0" />
        <rect x="190" y="100" width="30" height="6" rx="3" fill={ROJO} />
        <rect x="195" y="112" width="18" height="2.5" rx="1" fill="#cbd5e1" />
        <rect x="195" y="118" width="14" height="2.5" rx="1" fill="#cbd5e1" />
        <rect x="195" y="124" width="20" height="2.5" rx="1" fill="#cbd5e1" />
        <text x="205" y="135" textAnchor="middle" fontSize="6" fontWeight="700" fill="#16a34a" fontFamily="sans-serif">S/</text>
      </g>
    </svg>
  );
}
