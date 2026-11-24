import { Device } from 'mediasoup-client';
import { openSignaling, summarizeStats } from './common.js';

/**
 * SFU mode: every browser sends ONE copy of its audio/video to the server (send transport)
 * and receives one stream per remote participant (recv transport).
 */
export class SfuClient {
  mode = 'sfu';

  constructor({ roomId, onRemote, onRemoteGone }) {
    Object.assign(this, { roomId, onRemote, onRemoteGone });
    this.consumers = new Map(); // consumerId -> { consumer, peerId }
    this.seen = new Set(); // producerIds we already consume
    this.ready = false;
    this.queued = [];
  }

  // A newProducer can arrive while we are still creating our transports. Queue it, then drain it after join().
  #onNewProducer(p) {
    if (!this.ready) this.queued.push(p); else this.#consume(p);
  }

  async join() {
    this.signaling = await openSignaling({
      newProducer: (p) => this.#onNewProducer(p),
      peerLeft: ({ peerId }) => this.onRemoteGone(peerId),
      consumerClosed: ({ consumerId }) => this.consumers.delete(consumerId),
    });
    const { peerId, routerRtpCapabilities, producers } = await this.signaling.request('join', { roomId: this.roomId });
    this.peerId = peerId;
    this.device = new Device();
    await this.device.load({ routerRtpCapabilities });
    await this.signaling.request('setRtpCapabilities', { rtpCapabilities: this.device.recvRtpCapabilities });
    this.sendTransport = await this.#transport('send');
    this.recvTransport = await this.#transport('recv');
    for (const p of producers) await this.#consume(p);
    this.ready = true;
    for (const p of this.queued.splice(0)) await this.#consume(p);
  }

  async publish(stream) {
    for (const track of stream.getTracks()) await this.sendTransport.produce({ track });
  }

  async #transport(direction) {
    const info = await this.signaling.request('createTransport', { direction });
    const t = direction === 'send' ? this.device.createSendTransport(info) : this.device.createRecvTransport(info);
    t.on('connect', ({ dtlsParameters }, ok, fail) =>
      this.signaling.request('connectTransport', { transportId: t.id, dtlsParameters }).then(ok, fail));
    if (direction === 'send') {
      t.on('produce', ({ kind, rtpParameters }, ok, fail) =>
        this.signaling.request('produce', { transportId: t.id, kind, rtpParameters }).then(({ id }) => ok({ id }), fail));
    }
    return t;
  }

  async #consume({ peerId, producerId }) {
    if (this.seen.has(producerId)) return; // the join response and a notification can both mention the same producer
    this.seen.add(producerId);
    const info = await this.signaling.request('consume', { producerId, transportId: this.recvTransport.id });
    const consumer = await this.recvTransport.consume({ id: info.id, producerId, kind: info.kind, rtpParameters: info.rtpParameters });
    this.consumers.set(consumer.id, { consumer, peerId });
    await this.signaling.request('resume', { consumerId: consumer.id });
    this.onRemote({ peerId, kind: consumer.kind, track: consumer.track });
  }

  async stats() {
    return summarizeStats([await this.sendTransport.getStats(), await this.recvTransport.getStats()]);
  }

  close() { this.sendTransport?.close(); this.recvTransport?.close(); this.signaling?.close(); }
}
