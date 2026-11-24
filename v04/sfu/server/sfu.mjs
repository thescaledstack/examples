import * as mediasoup from 'mediasoup';
import { config } from './config.mjs';

/** One mediasoup Worker per CPU core (each is a separate C++ process). Rooms are spread over them round-robin. */
export class Sfu {
  workers = [];
  webRtcServers = new Map(); // worker.pid -> WebRtcServer (only in single-port mode)
  rooms = new Map();
  #next = 0;

  async start() {
    for (let i = 0; i < config.numWorkers; i++) {
      const worker = await mediasoup.createWorker({ logLevel: 'warn' });
      worker.on('died', () => {
        console.error(`mediasoup worker ${worker.pid} died, exiting`);
        process.exit(1); // a supervisor (systemd/docker restart policy) brings us back
      });
      if (config.webRtcServerPort) {
        const listenInfos = ['udp', 'tcp'].map((protocol) => ({
          protocol, ip: config.listenIp, announcedAddress: config.announcedAddress, port: config.webRtcServerPort,
        }));
        this.webRtcServers.set(worker.pid, await worker.createWebRtcServer({ listenInfos }));
      }
      this.workers.push(worker);
    }
  }

  async getRoom(roomId) {
    let room = this.rooms.get(roomId);
    if (!room) {
      const worker = this.workers[this.#next++ % this.workers.length];
      const router = await worker.createRouter({ mediaCodecs: config.mediaCodecs });
      room = new Room(roomId, router, this.webRtcServers.get(worker.pid), () => this.rooms.delete(roomId));
      this.rooms.set(roomId, room);
    }
    return room;
  }
}

/** A Room owns one Router. A Router routes RTP between the Producers and Consumers of its peers. */
export class Room {
  peers = new Map();
  constructor(id, router, webRtcServer, onEmpty) {
    this.id = id; this.router = router; this.webRtcServer = webRtcServer; this.onEmpty = onEmpty;
  }

  addPeer(peer) { this.peers.set(peer.id, peer); }

  removePeer(peer) {
    peer.close();
    this.peers.delete(peer.id);
    this.broadcast(peer.id, 'peerLeft', { peerId: peer.id });
    if (this.peers.size === 0) { this.router.close(); this.onEmpty(); }
  }

  broadcast(exceptPeerId, type, data) {
    for (const p of this.peers.values()) if (p.id !== exceptPeerId) p.notify(type, data);
  }

  existingProducers(exceptPeerId) {
    return [...this.peers.values()].filter((p) => p.id !== exceptPeerId)
      .flatMap((p) => [...p.producers.values()].map((pr) => ({ peerId: p.id, producerId: pr.id, kind: pr.kind })));
  }

  async createTransport() {
    const base = { initialAvailableOutgoingBitrate: 1_000_000 };
    if (this.webRtcServer) return this.router.createWebRtcTransport({ ...base, webRtcServer: this.webRtcServer });
    const listenInfos = ['udp', 'tcp'].map((protocol) => ({
      protocol, ip: config.listenIp, announcedAddress: config.announcedAddress, portRange: config.portRange,
    }));
    return this.router.createWebRtcTransport({ ...base, listenInfos });
  }
}

export class Peer {
  transports = new Map();
  producers = new Map();
  consumers = new Map();
  rtpCapabilities = null;
  constructor(id, send) { this.id = id; this.notify = send; }

  close() { for (const t of this.transports.values()) t.close(); } // closing a transport closes its producers/consumers
}
