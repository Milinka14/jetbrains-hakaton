import { useEffect, useState } from 'react';
import type { Tool } from '../../shared/types.ts';
import { clock, useGame } from './useGame.ts';
import { Room } from './Room.tsx';
import { Icon } from './Icon.tsx';
import { Pipeline, Receipt } from './Story.tsx';
import { JunieLab } from './JunieLab.tsx';
import { MiniMap } from './MiniMap.tsx';

const tools: [Tool, string, string][] = [
  ['debug', 'Debug', 'see values'], ['usages', 'Find Usages', 'who calls it'], ['search', 'Search', 'same word'],
];

export function Phone() {
  const [name, setName] = useState('');
  const [hideFixes, setHideFixes] = useState(false);
  const [bigMap, setBigMap] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [briefed, setBriefed] = useState(false);
  const [lab, setLab] = useState(false);
  const { state, send } = useGame(() => {
    const saved = sessionStorage.getItem('name');
    return saved ? { type: 'join', name: saved, id: sessionStorage.getItem('id') ?? undefined } : null;
  });
  const myId = state?.me?.id;
  const phase = state?.pub.phase;
  useEffect(() => { setHideFixes(false); if (phase !== 'live') { setBriefed(false); setSearchOpen(false); setLab(false); } }, [phase]);
  useEffect(() => { if (myId) sessionStorage.setItem('id', myId); }, [myId]);

  if (!state) return <main className="phone center">Connecting…</main>;
  const { pub, me } = state;

  if (!me) {
    return (
      <form className="phone center" onSubmit={(e) => {
        e.preventDefault();
        sessionStorage.setItem('name', name);
        send({ type: 'join', name });
      }}>
        <h1>Code Street View</h1>
        <label htmlFor="nick">Your nickname</label>
        <input id="nick" value={name} maxLength={16} onChange={(e) => setName(e.target.value)} required />
        <button className="primary">Join</button>
        <p className="notice">Copyright © 2026 JetBrains s.r.o. JetBrains, IntelliJ IDEA, WebStorm, DataGrip, Junie and their logos are trademarks of JetBrains s.r.o. · <a href="https://www.jetbrains.com">www.jetbrains.com</a></p>
      </form>
    );
  }

  const team = pub.teams[me.team];
  const header = (
    <header>
      <span><i className={`team-dot team${me.team}`} />{me.name} <span className="muted">· {team.name}</span></span><b>{clock(pub.secondsLeft)}</b>
    </header>
  );

  if (pub.phase === 'results') {
    return (
      <main className="phone">{header}
        <h1>{pub.winner === null ? 'The bug got away' : pub.winner === me.team ? 'You caught the bug!' : `${pub.teams[pub.winner].name} win`}</h1>
        <p>{team.score} points</p>
        {pub.winner !== null && <Receipt fixed />}
        <ul className="card">{pub.replay.map((r) => <li key={r.label}><b>{r.label}:</b> {r.text}</li>)}</ul>
      </main>
    );
  }
  if (!me.room) {
    return (
      <main className="phone">{header}
        <h1>{me.playing ? "You're in." : 'Next round is yours.'}</h1>
        <p>{pub.caseTitle}</p>
        <p className="muted">Walk into rooms of code, prove 3 clues by tapping the right line, then pick the fix. Your teammates start in other districts, so talk to each other.</p>
      </main>
    );
  }

  return (
    <main className="phone play">{header}
      <div className="case">
        <div className="muted">{pub.caseTitle}</div>
        <Pipeline proven={me.clues.map((c) => c.text !== null)} />
      </div>
      <div className="hint">Next: {me.hint}</div>
      <Room room={me.room} result={me.result} onMove={(to) => send({ type: 'move', to })} onBack={() => send({ type: 'back' })} onPick={(line) => send({ type: 'pin', line })} onUsages={() => send({ type: 'tool', tool: 'usages' })}>
        <button className={bigMap ? 'map big' : 'map'} onClick={() => setBigMap(!bigMap)} aria-label={bigMap ? 'Close map' : 'Open map'}>
          <MiniMap here={me.room.id} from={me.from} mates={me.mates} />
        </button>
      </Room>
      <div className="info" aria-live="polite">
        {me.message && <p className={me.message.includes('proven and shared') ? 'card good' : 'card warn'} key={me.message}>{me.message}</p>}
        {me.result ? (
          <section className="card">
            <b>{me.result.title}</b>
            {me.result.lines.map((l) => <div key={l}>{l}</div>)}
            {me.result.why && <div className="why">{me.result.why}</div>}
            {me.result.tool === 'search' && <button onClick={() => setSearchOpen(true)}>Show results</button>}
            {me.result.pickable && <div className="ask">Tap the line in the room that proves it.</div>}
          </section>
        ) : !me.message && <p className="muted">Tap a blue name in the code to jump to it. Find Usages shows who calls this room.</p>}
        {me.clues.filter((c) => c.text).map((c) => <div key={c.id} className="pinned">{c.label}: {c.text} <span className="muted">({c.by})</span></div>)}
      </div>
      <div className="dock">
        <div className="tools">
          {tools.map(([tool, label, what]) => (
            <button key={tool} className={me.result?.tool === tool ? `on ${tool}` : tool} disabled={me.cooldowns[tool] > 0} onClick={() => { setSearchOpen(tool === 'search'); send({ type: 'tool', tool }); }}>
              <Icon name={tool} />{label}<small>{me.cooldowns[tool] > 0 ? `${me.cooldowns[tool]}s` : what}</small>
            </button>
          ))}
        </div>
        {me.fixes && !hideFixes
          ? null
          : me.fixes
            ? <button className="primary" onClick={() => setHideFixes(false)}>Pick the fix</button>
            : <button className="junie" onClick={() => setLab(true)}>
                <img src="/logos/junie.svg" alt="" width="22" height="22" />
                {me.junie.status === 'working' ? `Junie is working… ${me.junie.secondsLeft}s` : 'Enter the Junie AI lab'}
              </button>}
      </div>
      {lab && <JunieLab me={me} onSend={() => send({ type: 'junie' })} onClose={() => setLab(false)} />}
      {!briefed && (
        <section className="intro" aria-label="Your mission">
          <h2>You are the developer on call</h2>
          <Receipt />
          <p>Walk through the code behind this shop. Prove what is wrong in three places, then fix it before the other team does.</p>
          <button className="primary" onClick={() => setBriefed(true)}>Start investigating</button>
        </section>
      )}
      {searchOpen && me.result?.tool === 'search' && (
        <section className="sheet" aria-label="Search">
          <b>Search everywhere</b>
          <div className="words">{['discount', 'total', 'orders'].map((w) => <button key={w} onClick={() => send({ type: 'tool', tool: 'search', word: w })}>{w}</button>)}</div>
          <div className="muted">{me.result.title}</div>
          {me.result.matches?.map((m) => <button key={m.to} className="match" data-to={m.to} onClick={() => { setSearchOpen(false); send({ type: 'move', to: m.to }); }}>{m.label}</button>)}
          <button onClick={() => setSearchOpen(false)}>Close</button>
        </section>
      )}
      {me.fixes && !hideFixes && !searchOpen && (
        <section className="sheet" aria-label="Pick the fix">
          <b>All clues pinned. Pick the fix.</b>
          <div className="muted">{me.fixLockedFor > 0 ? `Locked for ${me.fixLockedFor}s` : me.canFix ? 'One shot: a wrong fix lets the bug escape.' : 'Someone must stand in applyDiscount() to apply it.'}</div>
          {me.fixes.map((f) => (
            <button key={f.id} className="fix" disabled={!me.canFix} onClick={() => send({ type: 'fix', fix: f.id })}>{f.title}<code>{f.code}</code></button>
          ))}
          <button onClick={() => setHideFixes(true)}>Keep walking</button>
        </section>
      )}
    </main>
  );
}
