import type { District, PublicPlayer } from '../../shared/types.ts';

// Isometric city from the canvas design: one diamond of buildings per product.
const districts: [name: District, sub: string, colour: string, x: number, y: number][] = [
  ['IntelliJ IDEA', 'Kotlin & Java towers', '#B74DFF', 175, 140],
  ['WebStorm', 'Front-end boulevard', '#07C3F2', 495, 140],
  ['DataGrip', 'Database vaults', '#FCF84A', 495, 335],
];
const logo: Record<District, string> = { 'IntelliJ IDEA': 'intellij-idea', WebStorm: 'webstorm', DataGrip: 'datagrip' };
const blocks = [[0, -35, 70], [70, 0, 38], [-70, 2, 22], [0, 38, 30]];
const spots = [[28, 38], [-62, 36], [58, 30], [-30, 52], [95, 8], [-105, 6], [30, 62], [-40, -12]];

export function City({ players }: { players: PublicPlayer[] }) {
  return (
    <svg viewBox="0 0 670 450" role="img" aria-label="City map with live player positions">
      <g>
        <polygon points="175,257 331,335 175,413 19,335" fill="#3b2a6e" fillOpacity="0.35" stroke="#7b61ff" strokeWidth="2" strokeDasharray="8 5" />
        <circle cx="175" cy="335" r="34" fill="#1e1f22" stroke="#7b61ff" strokeWidth="3" className="pulse" />
        <image href="/logos/junie.svg" x="155" y="315" width="40" height="40" />
        <text x="21" y="269" fill="#b5a4ff" fontSize="18" fontWeight="800">AI wing</text>
        <text x="21" y="286" fill="#9da0a8" fontSize="12">Junie lab</text>
      </g>
      {districts.map(([name, sub, colour, x, y]) => (
        <g key={name}>
          <polygon points={`${x},${y - 78} ${x + 156},${y} ${x},${y + 78} ${x - 156},${y}`} fill="#2b2d30" fillOpacity="0.5" stroke={colour} strokeWidth="2" />
          {blocks.map(([dx, dy, h], i) => {
            const bx = x + dx, by = y + dy;
            return (
              <g key={i} fill={colour}>
                <polygon points={`${bx - 28},${by - h} ${bx},${by - h + 14} ${bx},${by + 14} ${bx - 28},${by}`} opacity="0.55" />
                <polygon points={`${bx + 28},${by - h} ${bx},${by - h + 14} ${bx},${by + 14} ${bx + 28},${by}`} opacity="0.75" />
                <polygon points={`${bx},${by - h - 14} ${bx + 28},${by - h} ${bx},${by - h + 14} ${bx - 28},${by - h}`} />
              </g>
            );
          })}
          <image href={`/logos/${logo[name]}.svg`} x={x - 154} y={y - 86} width="26" height="26" />
          <text x={x - 122} y={y - 66} fill={colour} fontSize="18" fontWeight="800">{name}</text>
          <text x={x - 154} y={y - 49} fill="#9da0a8" fontSize="12">{sub}</text>
          {players.filter((p) => p.district === name).map((p, i) => {
            const [dx, dy] = spots[i % spots.length];
            return (
              <g key={p.name + p.team} className="walker" style={{ transform: `translate(${x + dx}px, ${y + dy}px)` }}>
                <circle r="9" fill={p.team ? '#087CFA' : '#FE315D'} stroke="#fff" strokeWidth="2" />
                <rect x="13" y="-10" width={p.name.length * 7.5 + 12} height="20" rx="6" fill="#1e1f22" />
                <text x="19" y="4" fill="#fff" fontSize="12" fontWeight="700">{p.name}</text>
              </g>
            );
          })}
        </g>
      ))}
    </svg>
  );
}
