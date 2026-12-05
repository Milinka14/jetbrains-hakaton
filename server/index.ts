import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { networkInterfaces } from 'node:os';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import type { ClientMessage, ServerMessage } from '../shared/types.ts';
import { Game } from './game.ts';

const PORT = Number(process.env.PORT ?? 3000);
const dist = fileURLToPath(new URL('../web/dist', import.meta.url));
const types: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };

const lanAddress = Object.values(networkInterfaces()).flat().find((n) => n?.family === 'IPv4' && !n.internal)?.address ?? 'localhost';
const joinUrl = process.env.JOIN_URL ?? `http://${lanAddress}:${PORT}/`;

const http = createServer(async (req, res) => {
  const path = (req.url ?? '/').split('?')[0];
  if (path === '/favicon.ico') return void res.writeHead(204).end();
  if (path === '/join-url') return void res.end(joinUrl);
  const file = join(dist, normalize(path === '/' || path === '/screen' ? 'index.html' : path));
  if (!file.startsWith(dist + sep)) return void res.writeHead(403).end();
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end('Not found. Did you run "npm run build"?');
  }
});

// Practice mode is on for now. Start with PRACTICE=0 for the real timed game.
const game = new Game(process.env.PRACTICE !== '0');
const sockets = new Map<WebSocket, string | null>(); // player id, or null for the big screen
const wss = new WebSocketServer({ server: http, maxPayload: 1024 });

function send(socket: WebSocket) {
  if (socket.readyState !== WebSocket.OPEN) return;
  const id = sockets.get(socket);
  const message: ServerMessage = { type: 'state', pub: game.publicState(), me: id ? game.privateState(id) : null };
  socket.send(JSON.stringify(message));
}
const broadcast = () => { for (const socket of sockets.keys()) send(socket); };

wss.on('connection', (socket) => {
  sockets.set(socket, null);
  socket.on('error', () => socket.close());
  socket.on('message', (data) => {
    let msg: ClientMessage;
    try { msg = JSON.parse(String(data)); } catch { return; }
    if (typeof msg !== 'object' || msg === null) return;
    const id = sockets.get(socket);
    if (msg.type === 'join' && typeof msg.name === 'string') {
      const playerId = typeof msg.id === 'string' && game.players.has(msg.id) ? msg.id : randomUUID();
      game.join(playerId, msg.name);
      sockets.set(socket, playerId);
    } else if (id) {
      if (msg.type === 'move') game.move(id, String(msg.to));
      else if (msg.type === 'back') game.back(id);
      else if (msg.type === 'tool') game.useTool(id, msg.tool, msg.word);
      else if (msg.type === 'pin') game.pin(id, msg.line);
      else if (msg.type === 'junie') game.askJunie(id);
      else if (msg.type === 'fix') game.fix(id, String(msg.fix));
    }
    broadcast();
  });
  socket.on('close', () => {
    const id = sockets.get(socket);
    sockets.delete(socket);
    // Give a phone that locked or lost Wi-Fi time to come back.
    if (id) setTimeout(() => { if (![...sockets.values()].includes(id)) game.leave(id); }, 30_000);
  });
  send(socket);
});

setInterval(() => { game.tick(); broadcast(); }, 1000);

http.listen(PORT, () => {
  console.log(`Big screen: http://localhost:${PORT}/screen`);
  console.log(`Phones:     ${joinUrl}`);
});
