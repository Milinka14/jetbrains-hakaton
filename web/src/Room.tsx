import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import type { Door, District, RoomView, ToolResult } from '../../shared/types.ts';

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

export const products: Record<District, { logo: string; colour: string }> = {
  'IntelliJ IDEA': { logo: '/logos/intellij-idea.svg', colour: '#B74DFF' },
  WebStorm: { logo: '/logos/webstorm.svg', colour: '#07C3F2' },
  DataGrip: { logo: '/logos/datagrip.svg', colour: '#9775F8' },
};
const LOOK_LIMIT = 90;

/** A first-person room: drag to look around, tap a door to walk through it. */
export function Room({ room, result, onMove, onBack, onPick, onUsages, children }: {
  room: RoomView; result: ToolResult | null; onMove: (to: string) => void; onBack: () => void; onPick?: (line: number) => void; onUsages?: () => void; children?: ReactNode;
}) {
  // Doors for what the code calls are always there. Find Usages swaps in doors to the callers.
  // Three directions: up to whoever calls this room, sideways into what it calls, down into the database.
  const above = (result?.tool === 'usages' ? result.doors ?? [] : []).slice(0, 2);
  const down = room.calls.filter((d) => d.label.startsWith('shop.'));
  const doors = room.calls.filter((d) => !down.includes(d)).slice(0, 4);
  const links = new Map(room.calls.map((d) => [d.label.split(' › ')[1].replace('()', ''), d.to]));
  const product = products[room.district];
  const [yaw, setYaw] = useState(0);
  const [walking, setWalking] = useState<{ to: string; yaw: number; pitch: number } | null>(null);
  const [scale, setScale] = useState(1);
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; yaw: number; moved: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);
  const timer = useRef(0);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / 390));
    observer.observe(frame.current!);
    return () => { observer.disconnect(); clearTimeout(timer.current); };
  }, []);
  useEffect(() => { setYaw(0); setWalking(null); }, [room.id]);

  /** Face the way out (a side door, the ceiling hatch or the floor hatch), go through, then tell the server. */
  const walk = (to: string, side: number, pitch = 0) => {
    if (walking) return;
    const angle = pitch ? 0 : side === 0 ? -90 : 90;
    setWalking({ to, yaw: angle, pitch });
    setYaw(angle);
    timer.current = window.setTimeout(() => onMove(to), 650);
  };

  const press = (e: PointerEvent) => { drag.current = { x: e.clientX, yaw, moved: false }; };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || walking) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) < 8) return;
    if (!d.moved) { d.moved = true; setDragging(true); frame.current!.setPointerCapture(e.pointerId); }
    setYaw(Math.max(-LOOK_LIMIT, Math.min(LOOK_LIMIT, d.yaw - dx * 0.4)));
  };
  const release = () => { drag.current = null; setDragging(false); };

  const short = (label: string) => label.split(' › ')[1];
  const colour = '#3574f0';
  const sideOf = (to: string) => Math.max(0, doors.findIndex((d) => d.to === to)) % 2;
  const open = (to: string) => walk(to, sideOf(to), down.some((d) => d.to === to) ? -1 : 0);

  /** Names of things this code calls are links, like Go to Declaration in an IDE. */
  const code = (text: string) => {
    if (!links.size) return highlight(text);
    return text.split(new RegExp(`\\b(${[...links.keys()].join('|')})\\b`)).map((part, i) => {
      const to = i % 2 ? links.get(part) : undefined;
      if (!to) return <span key={i}>{highlight(part)}</span>;
      return <button key={i} className="link" data-link={to} onClick={(e) => { e.stopPropagation(); open(to); }}>{part}</button>;
    });
  };
  // Camera: perspective distance, then turn, then (while walking) step towards the door.
  // Step back while turning so a side door fits in view; move in again while walking.
  const back = walking ? 0 : (Math.abs(yaw) / LOOK_LIMIT) * 190;
  const camera = `translateZ(${300 - back}px) rotateX(${(walking?.pitch ?? 0) * 55}deg) rotateY(${yaw}deg)${walking && !walking.pitch ? ` translateX(${walking.yaw < 0 ? 150 : -150}px)` : ''}`;

  const wall = (side: number) => {
    const here = doors.filter((_, i) => i % 2 === side);
    return (
      <div className={`plane wall-side ${side ? 'wall-right' : 'wall-left'}`}>
        <div className="sign"><img src={product.logo} alt="" />{room.district}</div>
        {(here.length ? here : [undefined]).map((d, i) => (
          <div key={d?.to ?? 'shut'} className={`gate${d ? ' live' : ''}${walking && d?.to === walking.to ? ' opening' : ''}`}
            style={{ marginLeft: here.length > 1 ? (i ? 8 : -148) : -70 }} onClick={d ? () => walk(d.to, side) : undefined}>
            <div className="leaf" />
            {d && <span>{short(d.label)}</span>}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div ref={frame} className={`room${walking ? ' walking' : ''}${dragging ? ' dragging' : ''}`}
      style={{ '--district': product.colour, '--door': colour } as CSSProperties}
      onPointerDown={press} onPointerMove={move} onPointerUp={release} onPointerCancel={release}>
      <div className="stage" style={{ transform: `scale(${scale})` }}>
        <div className="world" key={room.id} style={{ transform: camera }}>
          <div className="plane ceiling">
            {above.map((d, i) => <div key={d.to} className="hatch up" style={{ marginLeft: above.length > 1 ? (i ? 8 : -148) : -70 }} onClick={() => walk(d.to, 0, 1)}><span>▲ {short(d.label)}</span></div>)}
          </div>
          <div className="plane floor">
            {down.map((d) => <div key={d.to} className="hatch down" style={{ marginLeft: -70 }} onClick={() => walk(d.to, 0, -1)}><span>▼ {short(d.label)}</span></div>)}
            {doors.length > 0 && <i className="trail to-left" />}
            {doors.length > 1 && <i className="trail to-right" />}
          </div>
          <div className="plane wall-front" />
          {wall(0)}
          {wall(1)}
          <div className="plane wall-back">
            <div className="monitor">
              <div className="tabs"><img src={product.logo} alt={room.district} /><span className="tab">{room.file}</span>{onUsages && <button className="file-name" onClick={onUsages}>{room.name} ⤴</button>}</div>
              <pre>
                {room.code.map((line, i) => (
                  <div className={`line${result?.values?.[i] ? ' hot' : ''}${result?.pickable ? ' pick' : ''}`} key={`${i}${result?.values?.[i] ?? ''}`} data-line={i}
                    style={{ animationDelay: `${i * 0.12}s` }}
                    role={result?.pickable ? 'button' : undefined} tabIndex={result?.pickable ? 0 : undefined}
                    onClick={result?.pickable ? () => onPick?.(i) : undefined} onKeyDown={(e) => result?.pickable && e.key === 'Enter' && onPick?.(i)}>
                    <span className="num">{result?.values?.[i] ? <i className="breakpoint" /> : i + 1}</span>
                    <span className="src" style={{ paddingLeft: `${line.length - line.trimStart().length}ch` }}>{result?.pickable ? highlight(line.trimStart()) : code(line.trimStart())}{result?.values?.[i] && <span className="value">{result.values[i]}</span>}</span>
                  </div>
                ))}
              </pre>
            </div>
          </div>
        </div>
      </div>
      <div className="fade" />
      <div className="hud" onPointerDown={(e) => e.stopPropagation()}>
        <div className="pill where">{room.district} › {room.name}</div>
        {result?.values && <div className="pill debugging">Debugger on</div>}
        {yaw > -LOOK_LIMIT && <button className="turn l" aria-label="Look left" onClick={() => setYaw(Math.max(-LOOK_LIMIT, yaw - 45))}>‹</button>}
        {yaw < LOOK_LIMIT && <button className="turn r" aria-label="Look right" onClick={() => setYaw(Math.min(LOOK_LIMIT, yaw + 45))}>›</button>}
        {above.length > 0 && (
          <div className="vertical top">{above.map((d) => <button key={d.to} data-to={d.to} onClick={() => walk(d.to, 0, 1)}>▲ {short(d.label)}</button>)}</div>
        )}
        {down.length > 0 && (
          <div className="vertical bottom">{down.map((d) => <button key={d.to} data-to={d.to} onClick={() => walk(d.to, 0, -1)}>▼ {short(d.label)} table</button>)}</div>
        )}
        <div className="exits">
          {doors.map((d, i) => <button key={d.to} data-to={d.to} onClick={() => walk(d.to, i % 2)}>{i % 2 ? '' : '‹ '}{short(d.label)}{i % 2 ? ' ›' : ''}</button>)}
        </div>
        {room.back && <button className="backstep" onClick={onBack}>↓ back to {short(room.back.label)}</button>}
        {children}
      </div>
    </div>
  );
}
