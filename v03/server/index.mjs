import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { config } from './config.mjs';
import { Peer, Sfu } from './sfu.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(here, '../client/dist');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.map': 'application/json' };

const sfu = new Sfu();
await sfu.start();
const meshRooms = new Map(); // roomId -> Map(peerId -> send): signaling relay only, used for the mesh comparison

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/health') return void res.writeHead(200).end('ok');
  if (url.pathname === '/debug/state' && process.env.DEBUG_ROUTES) {
    const rooms = [...sfu.rooms.values()].map((r) => ({
      id: r.id,
      peers: r.peers.size,
      producers: [...r.peers.values()].reduce((n, p) => n + p.producers.size, 0),
      consumers: [...r.peers.values()].reduce((n, p) => n + p.consumers.size, 0),
      transports: [...r.peers.values()].reduce((n, p) => n + p.transports.size, 0),
    }));
    return void res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ workers: sfu.workers.map((w) => w.pid), rooms }));
  }
  const file = path.join(dist, path.normalize(url.pathname === '/' ? '/index.html' : url.pathname));
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return void res.writeHead(404).end('not found');
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 64 * 1024 });

wss.on('connection', (ws) => {
  const id = crypto.randomUUID().slice(0, 8);
  const send = (type, data) => ws.readyState === ws.OPEN && ws.send(JSON.stringify({ type, data }));
  const state = { room: null, peer: null, meshRoom: null };

  ws.on('message', async (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return ws.close(1003, 'bad json'); }
    try {
      const data = await handle(msg.type, msg.data ?? {}, state, id, send);
      ws.send(JSON.stringify({ id: msg.id, ok: true, data }));
    } catch (err) {
      ws.send(JSON.stringify({ id: msg.id, ok: false, error: err.message }));
    }
  });

  ws.on('close', () => {
    if (state.room && state.peer) state.room.removePeer(state.peer);
    if (state.meshRoom) {
      state.meshRoom.delete(id);
      for (const s of state.meshRoom.values()) s('meshPeerLeft', { peerId: id });
    }
  });
});

const need = (cond, message) => { if (!cond) throw new Error(message); };

async function handle(type, data, state, id, send) {
  switch (type) {
    case 'join': {
      need(typeof data.roomId === 'string' && data.roomId.length <= 64, 'roomId required');
      need(!state.room, 'already joined');
      state.room = await sfu.getRoom(data.roomId);
      state.peer = new Peer(id, send);
      state.room.addPeer(state.peer);
      return { peerId: id, routerRtpCapabilities: state.room.router.rtpCapabilities, producers: state.room.existingProducers(id) };
    }
    case 'createTransport': {
      const { room, peer } = joined(state);
      const t = await room.createTransport();
      peer.transports.set(t.id, t);
      return { id: t.id, iceParameters: t.iceParameters, iceCandidates: t.iceCandidates, dtlsParameters: t.dtlsParameters };
    }
    case 'connectTransport': {
      const { peer } = joined(state);
      await transportOf(peer, data.transportId).connect({ dtlsParameters: data.dtlsParameters });
      return {};
    }
    case 'setRtpCapabilities': {
      joined(state).peer.rtpCapabilities = data.rtpCapabilities;
      return {};
    }
    case 'produce': {
      const { room, peer } = joined(state);
      const producer = await transportOf(peer, data.transportId).produce({ kind: data.kind, rtpParameters: data.rtpParameters, appData: { peerId: peer.id } });
      peer.producers.set(producer.id, producer);
      producer.on('transportclose', () => peer.producers.delete(producer.id));
      room.broadcast(peer.id, 'newProducer', { peerId: peer.id, producerId: producer.id, kind: producer.kind });
      return { id: producer.id };
    }
    case 'consume': {
      const { room, peer } = joined(state);
      need(peer.rtpCapabilities, 'send rtpCapabilities first');
      need(room.router.canConsume({ producerId: data.producerId, rtpCapabilities: peer.rtpCapabilities }), 'cannot consume this producer');
      // Created paused: the client resumes it once its side is ready, so the first keyframe is not lost.
      const consumer = await transportOf(peer, data.transportId).consume({ producerId: data.producerId, rtpCapabilities: peer.rtpCapabilities, paused: true });
      peer.consumers.set(consumer.id, consumer);
      const gone = () => { peer.consumers.delete(consumer.id); send('consumerClosed', { consumerId: consumer.id }); };
      consumer.on('transportclose', () => peer.consumers.delete(consumer.id));
      consumer.on('producerclose', gone);
      return { id: consumer.id, producerId: data.producerId, kind: consumer.kind, rtpParameters: consumer.rtpParameters };
    }
    case 'resume': {
      const c = joined(state).peer.consumers.get(data.consumerId);
      need(c, 'unknown consumer');
      await c.resume();
      return {};
    }
    case 'meshJoin': {
      need(typeof data.roomId === 'string' && data.roomId.length <= 64, 'roomId required');
      const room = meshRooms.get(data.roomId) ?? new Map();
      meshRooms.set(data.roomId, room);
      const peers = [...room.keys()];
      for (const s of room.values()) s('meshPeerJoined', { peerId: id });
      room.set(id, send);
      state.meshRoom = room;
      return { peerId: id, peers };
    }
    case 'meshSignal': {
      need(state.meshRoom, 'not in a mesh room');
      state.meshRoom.get(data.to)?.('meshSignal', { from: id, data: data.data });
      return {};
    }
    default:
      throw new Error(`unknown message type: ${type}`);
  }
}

function joined(state) { need(state.room && state.peer, 'join first'); return state; }
function transportOf(peer, id) { const t = peer.transports.get(id); need(t, 'unknown transport'); return t; }

server.listen(config.port, () => {
  const mode = config.webRtcServerPort ? `single port ${config.webRtcServerPort}` : `ports ${config.portRange.min}-${config.portRange.max}`;
  console.log(`http://127.0.0.1:${config.port}  workers=${sfu.workers.length}  media: ${mode}  announced=${config.announcedAddress ?? '(none)'}`);
});
