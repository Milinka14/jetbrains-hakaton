// The bigger picture: what is broken, where it lives, and what changes once it is fixed.
export function Receipt({ fixed }: { fixed?: boolean }) {
  return (
    <div className={fixed ? 'receipt fixed' : 'receipt'}>
      <b>ByteBazaar · order #4521</b>
      <div><span>Cart</span><span>€120.00</span></div>
      <div><span>Promo WINTER10</span><span>{fixed ? '−€12.00' : '10% off'}</span></div>
      <div className="total"><span>Charged</span><span>{fixed ? '€108.00' : '€12.00'}</span></div>
      <small>{fixed ? 'Correct. The losses have stopped.' : 'Wrong! It should be €108. Every order is losing money.'}</small>
    </div>
  );
}

const parts = [
  { name: 'Web page', says: 'shows €12', clue: 0 },
  { name: 'Price service', says: 'does the maths', clue: 2 },
  { name: 'Database', says: 'stores 0.1', clue: 1 },
];

/** The app as three connected parts. A part lights up once its clue is proven. */
export function Pipeline({ proven }: { proven: boolean[] }) {
  return (
    <ol className="pipeline">
      {parts.map((p) => (
        <li key={p.name} className={proven[p.clue] ? 'lit' : ''}>
          <b>{proven[p.clue] ? '✓ ' : ''}{p.name}</b>
          <small>{proven[p.clue] ? p.says : '?'}</small>
        </li>
      ))}
    </ol>
  );
}
