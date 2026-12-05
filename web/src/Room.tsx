import type { ReactNode } from 'react';
import type { RoomView, ToolResult } from '../../shared/types.ts';

// Enough highlighting for the short Kotlin, TypeScript, Python and SQL snippets in the case.
const token = /(`[^`]*`|"[^"]*")|\b(fun|val|return|function|const|def|for|in|SELECT|FROM)\b|\b([A-Z]\w*)\b|(\w+)(?=\()|\b(\d+(?:\.\d+)?)\b/g;
const kinds = ['str', 'kw', 'type', 'fn', 'num-lit'];

function highlight(line: string) {
  const out = [];
  let last = 0;
  for (const m of line.matchAll(token)) {
    const kind = kinds[m.slice(1).findIndex(Boolean)];
    out.push(line.slice(last, m.index), <span key={m.index} className={kind}>{m[0]}</span>);
    last = m.index + m[0].length;
  }
  out.push(line.slice(last));
  return out;
}

const badges: Record<string, string> = { 'IntelliJ IDEA': 'IJ', WebStorm: 'WS', PyCharm: 'PC', DataGrip: 'DG' };

// Geometry taken from the canvas design (390 x 440).
const slots = [
  { door: '10.9,186.3 43.7,164.3 43.7,333.6 10.9,413.4', pill: [4, 262], arrow: 'translate(86 378) scale(1 .5) rotate(-58)' },
  { door: '379.1,186.3 346.3,164.3 346.3,333.6 379.1,413.4', pill: [230, 262], arrow: 'translate(304 378) scale(1 .5) rotate(58)' },
];
const chevron = '-16,6 0,-10 16,6 16,14 0,-2 -16,14';

/** A first-person room: code on the back wall, doors in the side walls, arrows on the floor. */
export function Room({ room, result, onMove, onBack, children }: { room: RoomView; result: ToolResult | null; onMove: (to: string) => void; onBack: () => void; children?: ReactNode }) {
  const doors = (result?.doors ?? []).slice(0, slots.length);
  const colour = result?.tool === 'decl' ? '#087CFA' : result?.tool === 'search' ? '#21D789' : '#FE315D';
  const short = (label: string) => label.split(' › ')[1];
  return (
    <div className="room" key={room.id}>
      <svg viewBox="0 0 390 440">
        <polygon points="0,0 390,0 312,56 78,56" fill="#17181b" />
        <polygon points="0,0 78,56 78,250 0,440" fill="#222328" />
        <polygon points="390,0 312,56 312,250 390,440" fill="#25262b" />
        <polygon points="78,250 312,250 390,440 0,440" fill="#191a1d" />
        <polygon points="156,0 234,0 211,44 179,44" fill="#3d3557" fillOpacity="0.55" />
        <g stroke="#2a2c31">
          {[-3, -2, -1, 0, 1, 2, 3].map((i) => <line key={i} x1={195 + i * 29.3} y1="250" x2={195 + i * 48.8} y2="440" />)}
          {[276.6, 314.6, 364, 421].map((y) => { const x = 78 - (y - 250) * 0.41; return <line key={y} x1={x} y1={y} x2={390 - x} y2={y} />; })}
        </g>
        <path d="M0 0L78 56M390 0L312 56M78 250L0 440M312 250L390 440" stroke="#B74DFF" strokeOpacity="0.45" strokeWidth="1.5" />
        <rect x="78" y="56" width="234" height="194" fill="#2b2d30" stroke="#B74DFF" strokeOpacity="0.45" strokeWidth="1.5" />

        {slots.map((s, i) => !doors[i] && <polygon key={i} points={s.door} fill="#141518" stroke="#4a4d55" strokeWidth="1.5" />)}
        {doors.map((d, i) => {
          const s = slots[i];
          const [x, y] = s.pill;
          return (
            <g key={d.to} data-to={d.to} className="door" role="button" tabIndex={0} aria-label={`Walk to ${d.label}`}
              onClick={() => onMove(d.to)} onKeyDown={(e) => e.key === 'Enter' && onMove(d.to)}>
              <polygon points={s.door} fill="none" stroke={colour} strokeOpacity="0.3" strokeWidth="10" className="glow" />
              <polygon points={s.door} fill="#2d1a24" stroke={colour} strokeWidth="2.5" />
              <rect x={x} y={y} width="156" height="30" rx="15" fill="#1e1f22" stroke={colour} strokeWidth="1.5" />
              <text x={x + 78} y={y + 19} textAnchor="middle">{short(d.label)}</text>
              <g transform={s.arrow}><polygon points={chevron} fill="#fff" stroke="#000" strokeOpacity="0.35" /></g>
              <ellipse cx={i ? 304 : 86} cy="378" rx="34" ry="22" fill="transparent" />
            </g>
          );
        })}

        <ellipse cx="195" cy="396" rx="43" ry="12" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="2" />
        {room.back && (
          <g className="door" role="button" tabIndex={0} aria-label={`Back to ${room.back.label}`} onClick={onBack} onKeyDown={(e) => e.key === 'Enter' && onBack()}>
            <rect x="110" y="372" width="170" height="68" fill="transparent" />
            <g transform="translate(195 396) scale(1 .6) rotate(180)"><polygon points={chevron} fill="#fff" /></g>
            <text x="195" y="428" textAnchor="middle">back to {short(room.back.label)}</text>
          </g>
        )}
      </svg>
      <div className="back-wall">
        <div className="tabs">
          <span className={`product ${badges[room.district]}`}>{badges[room.district]}</span>
          <span className="tab">{room.file}</span>
        </div>
        <pre>
          {room.code.map((line, i) => (
            <div className={result?.values?.[i] ? 'line hot' : 'line'} key={i}>
              <span className="num">{result?.values?.[i] ? <i className="breakpoint" /> : i + 1}</span>
              <span className="src" style={{ paddingLeft: `${line.length - line.trimStart().length}ch` }}>{highlight(line.trimStart())}{result?.values?.[i] && <span className="value">{result.values[i]}</span>}</span>
            </div>
          ))}
        </pre>
      </div>
      <div className="pill where">{room.district} › {room.name}</div>
      {result?.values && <div className="pill debugging">Debugger on</div>}
      {children}
    </div>
  );
}
