import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClientMessage, ServerMessage } from '../../shared/types.ts';

/** Keeps a WebSocket open, reconnecting (and rejoining) after dropped Wi-Fi. */
export function useGame(hello: () => ClientMessage | null) {
  const [state, setState] = useState<ServerMessage | null>(null);
  const socket = useRef<WebSocket | null>(null);
  const send = useCallback((msg: ClientMessage) => {
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify(msg));
  }, []);
  useEffect(() => {
    let closed = false;
    let retry: number;
    const connect = () => {
      const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
      socket.current = ws;
      ws.onopen = () => { const msg = hello(); if (msg) send(msg); };
      ws.onmessage = (e) => setState(JSON.parse(e.data));
      ws.onclose = () => { if (!closed) retry = window.setTimeout(connect, 1000); };
    };
    connect();
    return () => { closed = true; clearTimeout(retry); socket.current?.close(); };
  }, []);
  return { state, send };
}

export const clock = (s: number) => s < 0 ? '' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
