import type { PrivateState } from '../../shared/types.ts';

/**
 * The AI room. Junie here is a scripted game character, not a live model: what it does
 * depends only on how much proven context the team can give it.
 */
export function JunieLab({ me, onSend, onClose }: { me: PrivateState; onSend: () => void; onClose: () => void }) {
  const proven = me.clues.filter((c) => c.text);
  const missing = me.clues.find((c) => !c.text);
  const { status, secondsLeft } = me.junie;

  const log: [kind: 'agent' | 'ok' | 'bad', text: string][] =
    proven.length === 0
      ? [['bad', 'I have no context. I could guess, but I would probably "fix" the wrong file.']]
      : status === 'idle'
        ? [['agent', `Ready. With ${proven.length} proven ${proven.length === 1 ? 'clue' : 'clues'} I know where to start.`]]
        : status === 'working'
          ? [['agent', `Reading your ${proven.length === 1 ? 'clue' : 'clues'}…`], ['agent', 'Following usages and declarations from there…'], ['agent', `Checking the evidence… about ${secondsLeft}s`]]
          : [['ok', 'Done. The new clue is on your team board. You still decide on the fix.']];

  return (
    <section className="lab" aria-label="Junie lab">
      <header>
        <img src="/logos/junie.svg" alt="" width="40" height="40" />
        <div><h2>Junie lab</h2><small>Your team's AI agent (simulated for this game)</small></div>
      </header>
      <div className={`orb ${status}`}><img src="/logos/junie.svg" alt="" width="64" height="64" /></div>
      <h3>Context you can give it</h3>
      <ul className="context">
        {me.clues.map((c) => <li key={c.id} className={c.text ? 'has' : ''}><b>{c.text ? '✓' : '○'} {c.label}</b><span>{c.text ?? 'not proven yet'}</span></li>)}
      </ul>
      <div className="console" aria-live="polite">
        {log.map(([kind, text]) => <p key={text} className={kind}>› {text}</p>)}
      </div>
      <p className="lesson">
        {proven.length === 0
          ? 'An agent without facts about your code can only guess.'
          : 'More proven context means a faster, better answer. That is why agents benefit from IDE code intelligence.'}
      </p>
      <button className="primary" disabled={status !== 'idle' || proven.length === 0 || !missing} onClick={onSend}>
        {status === 'working' ? 'Junie is working…' : status === 'done' ? 'Used this round' : `Send Junie (${proven.length > 1 ? 'fast' : 'slow'}: ${proven.length > 1 ? 6 : 12}s)`}
      </button>
      <button onClick={onClose}>Back to the code</button>
    </section>
  );
}
