import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import type { District } from '../../shared/types.ts';
import { clock, useGame } from './useGame.ts';

const districts: [District, string, string][] = [
  ['IntelliJ IDEA', 'Kotlin towers', '#FE315D'], ['WebStorm', 'Front-end boulevard', '#07C3F2'],
  ['PyCharm', 'Python gardens', '#21D789'], ['DataGrip', 'Database vaults', '#FCF84A'],
];

export function Screen() {
  const { state } = useGame(() => ({ type: 'screen' }));
  const [join, setJoin] = useState({ url: '', qr: '' });
  useEffect(() => {
    fetch('/join-url').then((r) => r.text()).then(async (url) => setJoin({ url, qr: await QRCode.toDataURL(url, { width: 260, margin: 1 }) }));
  }, []);
  if (!state) return <main className="screen">Connecting…</main>;
  const { pub } = state;

  return (
    <main className="screen">
      <header>
        <h1>Code Street View</h1>
        <span>{pub.caseTitle}</span>
        <b>{pub.phase === 'lobby' && pub.players.length === 0 ? 'Scan to play' : clock(pub.secondsLeft)}</b>
      </header>
      {pub.phase === 'results' ? (
        <section className="card big">
          <h2>{pub.winner === null ? 'The bug got away' : `${pub.teams[pub.winner].name} caught the bug`}</h2>
          <ol>{pub.replay.map((r) => <li key={r}>{r}</li>)}</ol>
          <h3>What you just used</h3>
          <div className="used">
            <div><b>Debugger</b>Real values next to your code while it runs.</div>
            <div><b>Find Usages</b>Every place that calls a piece of code.</div>
            <div><b>Database tools</b>Query the data your code reads.</div>
            <div><b>Junie</b>A coding agent that works better with real context.</div>
          </div>
        </section>
      ) : (
        <section className="city">
          <svg className="roads" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="M25 25H75V75H25Z M25 25L75 75 M75 25L25 75" />
          </svg>
          {districts.map(([d, kind, colour]) => (
            <div className="district" key={d} style={{ borderColor: colour }}>
              <h2 style={{ color: colour }}>{d}</h2>
              <div className="muted">{kind}</div>
              <div className="people">
                {pub.players.filter((p) => p.district === d).map((p, i) => (
                  <span key={i} className={`dot team${p.team}`}>{p.name}{p.bot ? ' (bot)' : ''}</span>
                ))}
              </div>
              <div className="skyline" aria-hidden="true">
                {[44, 70, 52, 88, 60, 76, 40].map((h, i) => <i key={i} style={{ height: `${h}%`, color: colour }} />)}
              </div>
            </div>
          ))}
          {pub.phase === 'lobby' && <div className="banner">Scan the code. Walk inside the code. Catch the bug.</div>}
        </section>
      )}
      <aside>
        {join.qr && <img src={join.qr} width="200" height="200" alt="QR code to join" />}
        <div className="muted">{join.url}</div>
        {pub.teams.map((t, i) => (
          <div className={`card team${i}`} key={t.name}><b>{t.name}</b><div>{t.cluesFound}/3 clues · {t.score} points</div></div>
        ))}
        {pub.phase === 'live' && <ul className="muted">{pub.trace.map((t, i) => <li key={i}>{t}</li>)}</ul>}
        {pub.detectives.length > 0 && <div className="card"><b>Best detectives</b>{pub.detectives.map((d, i) => <div key={i}>{d.name}: {d.clues} {d.clues === 1 ? 'clue' : 'clues'}</div>)}</div>}
        {pub.best.length > 0 && <div className="card"><b>Today's best</b>{pub.best.map((b, i) => <div key={i}>{b.team} {clock(b.seconds)}</div>)}</div>}
      </aside>
    </main>
  );
}
