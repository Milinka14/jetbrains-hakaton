// Fixed top-down layout: one quarter per product. Lines are calls, from caller to callee.
const places: Record<string, [x: number, y: number, name: string]> = {
  cartPage: [30, 30, 'showCart'], cartView: [85, 52, 'renderTotal'], format: [30, 70, 'formatPrice'],
  checkout: [165, 40, 'total'], discount: [235, 30, 'applyDiscount'], invoiceJob: [320, 30, 'run'],
  promoRepo: [190, 70, 'active'], tax: [145, 70, 'addTax'], audit: [325, 70, 'log'],
  taxRates: [140, 104, 'rateFor'], cache: [235, 104, 'cached'], mailer: [285, 62, 'send'], legacy: [325, 104, 'oldDiscount'],
  promoTable: [150, 142, 'promotions'], ordersTable: [260, 142, 'orders'],
};
const calls = [
  ['cartPage', 'cartView'], ['cartView', 'format'], ['cartView', 'checkout'], ['checkout', 'discount'], ['checkout', 'promoRepo'],
  ['checkout', 'tax'], ['checkout', 'audit'], ['tax', 'taxRates'], ['promoRepo', 'promoTable'], ['promoRepo', 'cache'],
  ['invoiceJob', 'discount'], ['invoiceJob', 'ordersTable'], ['invoiceJob', 'mailer'],
];
const quarters: [name: string, x: number, y: number, w: number, h: number, colour: string][] = [
  ['WebStorm', 2, 2, 108, 114, '#07C3F2'], ['IntelliJ IDEA', 114, 2, 244, 114, '#FE315D'], ['DataGrip', 114, 120, 244, 40, '#FCF84A'],
];

export function MiniMap({ here, from, mates }: { here: string; from: string | null; mates: { name: string; room: string }[] }) {
  return (
    <svg className="minimap" viewBox="0 0 360 160" role="img" aria-label={`Map. You are in ${places[here][2]}.`}>
      {quarters.map(([name, x, y, w, h, colour]) => (
        <g key={name}>
          <rect x={x} y={y} width={w} height={h} rx="8" fill={colour} fillOpacity="0.07" stroke={colour} strokeOpacity="0.45" />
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
