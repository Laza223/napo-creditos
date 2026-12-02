/**
 * Arte del ícono de la app (monograma: N blanca con escuadra sobre negro, con el aro fino).
 * Es JSX para `ImageResponse`: solo elementos y estilos en línea que entiende ese motor.
 */
export function IconArt({ size, maskable = false }: { size: number; maskable?: boolean }) {
  // En los íconos "maskable" Android recorta los bordes: el dibujo va más chico, dentro de la zona segura.
  const inner = Math.round(size * (maskable ? 0.72 : 0.94));
  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#000000",
      }}
    >
      <svg width={inner} height={inner} viewBox="0 0 120 120">
        <circle cx="60" cy="60" r="56" fill="none" stroke="#ffffff" strokeWidth="1.6" />
        <g fill="#ffffff" transform="translate(30 30) scale(0.5)">
          <path d="M41 13.5 L46 18.5 L101.5 18.5 L101.5 101.5 L49 101.5 L44 106.5 L106.5 106.5 L106.5 13.5 Z" />
          <path d="M17 30 H29.5 V96 H17 Z" />
          <path d="M77.5 30 H90 V96 H77.5 Z" />
          <path d="M17 30 H29.5 L90 96 H77.5 Z" />
        </g>
      </svg>
    </div>
  );
}
