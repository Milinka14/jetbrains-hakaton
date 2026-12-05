// Fixed top-down layout: one quarter per product. Lines are calls, from caller to callee.
const places: Record<string, [x: number, y: number, name: string]> = {
  cartPage: [45, 34, 'showCart'], cartView: [133, 34, 'renderTotal'],
  checkout: [227, 34, 'total'], discount: [315, 34, 'applyDiscount'],
  promoRepo: [227, 66, 'active'], invoiceJob: [315, 66, 'run'],
  promoLoader: [45, 118, 'load_promos'], promoParser: [133, 118, 'parse_rate'],
  promoTable: [227, 118, 'promotions'], ordersTable: [315, 118, 'orders'],
};
const calls = [
  ['cartPage', 'cartView'], ['cartView', 'checkout'], ['checkout', 'discount'], ['checkout', 'promoRepo'],
  ['invoiceJob', 'discount'], ['promoLoader', 'promoParser'],
];
const quarters: [name: string, x: number, y: number, colour: string][] = [
  ['WebStorm', 2, 2, '#07C3F2'], ['IntelliJ IDEA', 182, 2, '#FE315D'],
  ['PyCharm', 2, 86, '#21D789'], ['DataGrip', 182, 86, '#FCF84A'],
];

export function MiniMap({ here, from, mates }: { here: string; from: string | null; mates: { name: string; room: string }[] }) {
  return (
    <svg className="minimap" viewBox="0 0 360 160" role="img" aria-label={`Map. You are in ${places[here][2]}.`}>
      {quarters.map(([name, x, y, colour]) => (
        <g key={name}>
          <rect x={x} y={y} width="176" height={y < 50 ? 80 : 72} rx="8" fill={colour} fillOpacity="0.07" stroke={colour} strokeOpacity="0.45" />
          <text x={x + 7} y={y + 12} fill={colour} fontSize="9" fontWeight="700">{name}</text>
        </g>
      ))}
      {calls.map(([a, b]) => <line key={a + b} x1={places[a][0]} y1={places[a][1]} x2={places[b][0]} y2={places[b][1]} stroke="#5a5d63" strokeWidth="1.5" />)}
      {from && <line x1={places[from][0]} y1={places[from][1]} x2={places[here][0]} y2={places[here][1]} stroke="#fff" strokeWidth="2" strokeDasharray="4 3" />}
      {Object.entries(places).map(([id, [x, y, name]]) => (
        <g key={id}>
          {id === here && <circle cx={x} cy={y} r="11" fill="none" stroke="#fff" strokeWidth="2" className="pulse" />}
          <circle cx={x} cy={y} r="6" fill={id === here ? '#fff' : '#393b40'} stroke="#9da0a8" />
          {mates.some((m) => m.room === id) && <circle cx={x + 8} cy={y - 7} r="4" fill="#FE315D" />}
          <text x={x} y={y + 18} textAnchor="middle" fontSize="9" fill={id === here ? '#fff' : '#9da0a8'} fontWeight={id === here ? 700 : 400}>
            {id === here ? `YOU · ${name}` : name}
          </text>
        </g>
      ))}
    </svg>
  );
}
