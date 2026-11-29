import type { MarkerShape } from "../model/types";

export function starPoints(outer: number, inner: number): string {
  const points: string[] = [];
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    points.push(`${(radius * Math.cos(angle)).toFixed(2)},${(radius * Math.sin(angle)).toFixed(2)}`);
  }
  return points.join(" ");
}

export function ShapeGlyph({ shape, size, color }: { shape: MarkerShape; size: number; color: string }) {
  const r = size / 2;
  switch (shape) {
    case "dot":
      return <circle r={r * 0.78} fill={color} />;
    case "star":
      return <polygon points={starPoints(r, r * 0.42)} fill={color} />;
    case "diamond":
      return <polygon points={`0,${-r} ${r * 0.78},0 0,${r} ${-r * 0.78},0`} fill={color} />;
    case "square":
      return <rect x={-r * 0.78} y={-r * 0.78} width={r * 1.56} height={r * 1.56} rx="1.5" fill={color} />;
    case "triangle":
      return <polygon points={`0,${-r} ${r * 0.9},${r * 0.78} ${-r * 0.9},${r * 0.78}`} fill={color} />;
    case "heart":
      return (
        <path
          transform={`translate(-12 -13) scale(${size / 24})`}
          d="M12 21s-6.7-4.35-9.33-8.15C.5 10.05.7 6.2 3.5 4.7 6 3.4 8.5 4.2 10 6.3L12 8.8l2-2.5c1.5-2.1 4-2.9 6.5-1.6 2.8 1.5 3 5.35.83 8.15C18.7 16.65 12 21 12 21z"
          fill={color}
        />
      );
    case "ring":
      return <circle r={r * 0.72} fill="none" stroke={color} strokeWidth={Math.max(2, size / 6)} />;
    case "cross": {
      const arm = Math.max(2, size * 0.26);
      return (
        <g fill={color}>
          <rect x={-arm / 2} y={-r} width={arm} height={size} rx="1" />
          <rect x={-r} y={-arm / 2} width={size} height={arm} rx="1" />
        </g>
      );
    }
    default:
      return <circle r={r * 0.78} fill={color} />;
  }
}

export function ShapeIcon({ shape, color }: { shape: MarkerShape; color: string }) {
  return (
    <svg viewBox="-12 -12 24 24" width="20" height="20" aria-hidden="true">
      <ShapeGlyph shape={shape} size={18} color={color} />
    </svg>
  );
}
