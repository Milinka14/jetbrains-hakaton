import { useEffect, useState, type ReactNode } from 'react';
import QRCode from 'qrcode';
import type { District, PublicState, RoomView, ToolResult } from '../../shared/types.ts';
import { clock, useGame } from './useGame.ts';
import { City } from './City.tsx';
import { Room } from './Room.tsx';
import { Icon } from './Icon.tsx';
import { Pipeline, Receipt } from './Story.tsx';

const colours: Record<District, string> = { 'IntelliJ IDEA': '#B74DFF', WebStorm: '#07C3F2', DataGrip: '#FCF84A' };

// A made-up room for the lobby, deliberately unrelated to the case so it gives nothing away.
const demoRoom: RoomView = {
  id: 'demo', district: 'IntelliJ IDEA', file: 'Greeting.kt', name: 'greet()', back: null, calls: [],
  code: ['fun greet(name: String) {', '  val text = "Hi, $name"', '  println(text)', '}'],
};
const demoResult: ToolResult = { tool: 'debug', title: '', lines: [], values: { 1: '"Hi, booth"' } };

function Shell({ middle, right, footer, children }: { middle: ReactNode; right: ReactNode; footer: ReactNode; children: ReactNode }) {
  return (
    <main className="tv">
      <div className="tv-top">
        <div className="brand"><span className="jb"><img src="/logos/jetbrains.svg" alt="JetBrains" /></span>Code Street View</div>
        <div className="tv-middle">{middle}</div>
        <div className="tv-right">{right}</div>
      </div>
      <div className="tv-body">{children}</div>
      <footer>{footer}</footer>
      <div className="notice tv-notice">Copyright © 2026 JetBrains s.r.o. JetBrains, IntelliJ IDEA, WebStorm, DataGrip, Junie and their logos are trademarks of JetBrains s.r.o. · www.jetbrains.com</div>
    </main>
  );
}

const Stat = ({ label, value, yellow }: { label: string; value: string; yellow?: boolean }) => (
  <div className="stat"><small>{label}</small><b className={yellow ? 'yellow' : ''}>{value}</b></div>
);

export function Screen() {
  const { state } = useGame(() => ({ type: 'screen' }));
  const [join, setJoin] = useState({ url: '', qr: '' });
  useEffect(() => {
    fetch('/join-url').then((r) => r.text()).then(async (url) => setJoin({ url, qr: await QRCode.toDataURL(url, { width: 260, margin: 1 }) }));
  }, []);
  if (!state) return <main className="tv">Connecting…</main>;
  const { pub } = state;
  const qr = (size: number) => join.qr && <img src={join.qr} width={size} height={size} alt={`QR code to join: ${join.url}`} />;
  const next = `Scan to join the next round${pub.waiting ? ` · ${pub.waiting} waiting` : ''}`;
  if (pub.phase === 'lobby') return <Lobby pub={pub} qr={qr(170)} url={join.url} />;
  if (pub.phase === 'results') return <Results pub={pub} qr={qr(76)} next={next} />;

  return (
    <Shell
      middle={<><small>ROUND {pub.round}</small><strong>{pub.caseTitle}</strong></>}
      right={<><Stat label="MONEY LOST" value={`€${pub.moneyLost.toLocaleString('en')}`} yellow />{pub.secondsLeft >= 0 && <Stat label="TIME LEFT" value={clock(pub.secondsLeft)} />}</>}
      footer={<><span>The crowd sees who is where, never what they found.</span><span>{next}</span></>}
    >
      <section className="race">
        <h4>THE RACE</h4>
        {pub.teams.map((t, i) => {
          const found = t.clues.filter((c) => c.by).length;
          return (
            <div className="panel" key={t.name}>
              <div className={`team-name team${i}`}><i className="team-dot" />{t.name}</div>
              <div className="progress"><div><span style={{ width: `${(found / t.clues.length) * 100}%`, background: i ? '#087CFA' : '#FE315D' }} /></div>{found}/{t.clues.length} clues</div>
              {t.clues.map((c) => <div className="row" key={c.label}><span className={c.by ? 'ok' : 'muted'}>{c.by ? '✓' : '○'}</span><b>{c.label}</b><span className="muted">{c.by ?? 'searching'}</span></div>)}
              <div className="row"><span className="muted">✕</span><b>Dead ends</b><span className="muted">{t.deadEnds}</span></div>
            </div>
          );
        })}
        <p className="muted">First team to prove all 3 clues gets one shot at the fix.</p>
      </section>
      <section className="map-area">
        <div className="map-head"><span>City map · live positions</span><span>Clue contents stay on players' phones</span></div>
        <City players={pub.players} />
        {pub.teams.map((t, i) => (
          <div className="flow" key={t.name}><span className={`team${i}`}>{t.name}</span><Pipeline proven={t.clues.map((c) => c.by !== null)} /></div>
        ))}
      </section>
      <section className="trace">
        <h4>LIVE TRACE</h4>
        <ul>
          {pub.trace.map((e, i) => (
            <li key={i}>
              <time>{clock(Math.max(0, e.at))}</time>
              <div>
                <i className={`team-dot team${e.team}`} /><b>{e.who}</b> {e.text}
                {e.tag && <div className={e.tag === 'clue' ? 'ok' : 'muted'}>{e.tag === 'clue' ? 'Clue proven' : e.tag === 'dead' ? 'Dead end' : 'Bug escaped'}</div>}
              </div>
            </li>
          ))}
        </ul>
        <div className="join-small">{qr(96)}<span className="muted">Scan to join</span></div>
      </section>
    </Shell>
  );
}

function Lobby({ pub, qr, url }: { pub: PublicState; qr: ReactNode; url: string }) {
  return (
    <Shell
      middle={<span className="muted">Free to play · no app, no sign-up</span>}
      right={pub.players.length > 0 && <Stat label="NEXT ROUND" value={clock(pub.secondsLeft)} yellow />}
      footer={<>
        <span>{pub.best.length ? <>Today's best: {pub.best.map((b) => `${b.team} ${clock(b.seconds)}`).join(' · ')}</> : 'No winners yet today. Be the first.'}</span>
        <span>{url}</span>
      </>}
    >
      <section className="pitch">
        <h4 className="purple">A JETBRAINS BOOTH GAME</h4>
        <h1>Walk inside the code.<br />Catch the bug.</h1>
        <p>Scan in, team up with the people next to you and chase a bug through three JetBrains districts and an AI lab using IDE tools.</p>
        <Receipt />
        <div className="scan">{qr}<div><h2>Scan to join</h2><p>Pick a nickname.</p><span className="chip">Teams of up to 4</span><span className="chip">Bots fill empty spots</span></div></div>
      </section>
      <section className="preview">
        <div className="demo" inert><Room room={demoRoom} result={demoResult} onMove={() => {}} onBack={() => {}} /></div>
        <h4>NEXT ROUND · TEAMS FILLING UP</h4>
        <div className="filling">
          {pub.teams.map((t, i) => {
            const members = pub.players.filter((p) => p.team === i);
            return (
              <div className="panel" key={t.name}>
                <div className={`team-name team${i}`}><i className="team-dot" />{t.name}<span className="muted">{members.length}/4</span></div>
                <div>{members.map((p, n) => <span className="chip" key={n}>{p.name}</span>)}{members.length < 4 && <span className="chip open">{4 - members.length} spots open</span>}</div>
              </div>
            );
          })}
        </div>
      </section>
    </Shell>
  );
}

function Results({ pub, qr, next }: { pub: PublicState; qr: ReactNode; next: string }) {
  const w = pub.winner;
  const used: [Parameters<typeof Icon>[0]['name'], string, string][] = [
    ['usages', 'Find Usages', 'Shows every place that uses a piece of code.'],
    ['debug', 'Debugger values', 'Real values right next to your code while it runs.'],
    ['decl', 'Go to Declaration', 'Tap a name to jump to where it is defined, tables included.'],
    ['search', 'Junie', 'A coding agent that works better with real context.'],
  ];
  return (
    <Shell
      middle={<><small className="ok">{w === null ? 'CASE UNSOLVED' : 'CASE SOLVED'}</small><strong>{pub.caseTitle}</strong></>}
      right={<Stat label="NEXT ROUND" value={clock(pub.secondsLeft)} yellow />}
      footer={<><span>{pub.detectives.length ? <>Best detectives today: {pub.detectives.map((d) => `${d.name} (${d.clues})`).join(' · ')}</> : ''}</span><span>{next}</span></>}
    >
      <section className="summary">
        <div className="panel winner">
          <div>
            <h4>{w === null ? 'TIME UP' : 'WINNER'}</h4>
            <h1 className={w === null ? '' : `team${w}`}>{w === null ? 'The bug got away' : pub.teams[w].name}</h1>
            {w !== null && <p>caught the bug in <b>{clock(pub.solvedIn ?? 0)}</b> and stopped the losses at <b className="yellow">€{pub.moneyLost.toLocaleString('en')}</b></p>}
          </div>
          <div className="scores">{pub.teams.map((t, i) => <div key={t.name} className={`team${i}`}>{t.name} <b>{t.score}</b></div>)}</div>
        </div>
        {w !== null && <Receipt fixed />}
        <h4>REPLAY · HOW TO CRACK IT</h4>
        <div className="replay">
          {pub.replay.map((r, i) => (
            <div className="panel" key={r.label}>
              <small style={{ color: colours[r.district] }}>● {r.district.toUpperCase()} · 0{i + 1}</small>
              <b>{r.label}</b><span>{r.text}</span><span className="muted">{r.by}</span>
            </div>
          ))}
        </div>
        <div className="panel fix-diff">
          <h4>THE FIX · PriceService.kt</h4>
          <code className="minus">- return price * rate</code>
          <code className="plus">+ return price * (1 - rate)</code>
        </div>
      </section>
      <section className="used">
        <h4>WHAT YOU JUST USED</h4>
        {used.map(([icon, name, text]) => <div className="panel" key={name}><Icon name={icon} /><div><b>{name}</b><span className="muted">{text}</span></div></div>)}
        <div className="cta">{qr}<div><b>Want these for real?</b><span className="muted">Students get JetBrains IDEs free. Ask us at the booth.</span></div></div>
      </section>
    </Shell>
  );
}
