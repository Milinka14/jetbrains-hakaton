import { useEffect, useState } from 'react';
import type { Tool } from '../../shared/types.ts';
import { clock, useGame } from './useGame.ts';
import { Room } from './Room.tsx';
import { Icon } from './Icon.tsx';
import { MiniMap } from './MiniMap.tsx';

const tools: [Tool, string, string][] = [
  ['debug', 'Debug', 'see values'], ['decl', 'Go to Decl.', 'what it calls'],
  ['usages', 'Find Usages', 'who calls it'], ['search', 'Search', 'same word'],
];

export function Phone() {
  const [name, setName] = useState('');
  const [hideFixes, setHideFixes] = useState(false);
  const [bigMap, setBigMap] = useState(false);
  const { state, send } = useGame(() => {
    const saved = sessionStorage.getItem('name');
    return saved ? { type: 'join', name: saved, id: sessionStorage.getItem('id') ?? undefined } : null;
  });
  const myId = state?.me?.id;
  const phase = state?.pub.phase;
  useEffect(() => { setHideFixes(false); }, [phase]);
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
        <ul className="card">{pub.replay.map((r) => <li key={r}>{r}</li>)}</ul>
      </main>
    );
  }
  if (!me.room) {
    return (
      <main className="phone">{header}
        <h1>{me.playing ? "You're in." : 'Next round is yours.'}</h1>
        <p>{pub.caseTitle}</p>
        <p className="muted">Walk into rooms of code, use IDE tools, pin 3 clues, then pick the fix. Your teammates start in other districts, so talk to each other.</p>
      </main>
    );
  }

  const canPin = me.result?.canPin && !me.clues.find((c) => c.id === me.result!.canPin)?.text;
  return (
    <main className="phone play">{header}
      <div className="case">
        <div className="muted">{pub.caseTitle}</div>
        <ol className="slots">
          {me.clues.map((c) => <li key={c.id} className={c.text ? 'found' : ''}>{c.text ? '✓ ' : ''}{c.label}</li>)}
        </ol>
      </div>
      <div className="hint">Next: {me.hint}</div>
      <Room room={me.room} result={me.result} onMove={(to) => send({ type: 'move', to })} onBack={() => send({ type: 'back' })}>
        <button className={bigMap ? 'map big' : 'map'} onClick={() => setBigMap(!bigMap)} aria-label={bigMap ? 'Close map' : 'Open map'}>
          <MiniMap here={me.room.id} from={me.from} mates={me.mates} />
        </button>
      </Room>
      <div className="info" aria-live="polite">
        {me.message ? <p className="card warn">{me.message}</p>
          : me.result ? <section className="card"><b>{me.result.title}</b>{me.result.lines.map((l) => <div key={l}>{l}</div>)}</section>
          : <p className="muted">Use a tool. Doors appear when a tool finds a way out.</p>}
        {me.clues.filter((c) => c.text).map((c) => <div key={c.id} className="pinned">{c.label}: {c.text} <span className="muted">({c.by})</span></div>)}
      </div>
      <div className="dock">
        <div className="tools">
          {tools.map(([tool, label, what]) => (
            <button key={tool} className={me.result?.tool === tool ? `on ${tool}` : tool} disabled={me.cooldowns[tool] > 0} onClick={() => send({ type: 'tool', tool })}>
              <Icon name={tool} />{label}<small>{me.cooldowns[tool] > 0 ? `${me.cooldowns[tool]}s` : what}</small>
            </button>
          ))}
        </div>
        {canPin
          ? <button className="primary" onClick={() => send({ type: 'pin' })}><Icon name="pin" /> Share clue with team</button>
          : me.fixes && !hideFixes
            ? null
            : me.fixes
              ? <button className="primary" onClick={() => setHideFixes(false)}>Pick the fix</button>
              : <button className="junie" disabled={me.junie.status !== 'idle'} onClick={() => send({ type: 'junie' })}>
                  {me.junie.status === 'working' ? `Junie is searching… ${me.junie.secondsLeft}s` : me.junie.status === 'done' ? 'Junie has helped this round' : 'Brief Junie (once per round)'}
                </button>}
      </div>
      {me.fixes && !hideFixes && (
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
