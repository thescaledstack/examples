import { openSignaling, summarizeStats } from './common.js';

/**
 * Mesh mode (for comparison): one RTCPeerConnection to EVERY other participant.
 * Each browser encodes and uploads its video N-1 times. The server only relays signaling.
 */
export class MeshClient {
  mode = 'mesh';

  constructor({ roomId, onRemote, onRemoteGone }) {
    Object.assign(this, { roomId, onRemote, onRemoteGone });
    this.pcs = new Map();
    this.chain = new Map();
  }

  async join(stream) {
    this.stream = stream;
    this.signaling = await openSignaling({
      meshSignal: ({ from, data }) => this.#onSignal(from, data),
      meshPeerLeft: ({ peerId }) => { this.pcs.get(peerId)?.close(); this.pcs.delete(peerId); this.onRemoteGone(peerId); },
    });
    const { peerId, peers } = await this.signaling.request('meshJoin', { roomId: this.roomId });
    this.peerId = peerId;
    for (const remote of peers) await this.#offerTo(remote); // the newcomer calls everyone already in the room
  }

  #peer(remoteId) {
    const pc = new RTCPeerConnection({ iceServers: [] });
    this.pcs.set(remoteId, pc);
    for (const track of this.stream.getTracks()) pc.addTrack(track, this.stream);
    pc.onicecandidate = (e) => e.candidate && this.#send(remoteId, { candidate: e.candidate });
    pc.ontrack = (e) => this.onRemote({ peerId: remoteId, kind: e.track.kind, track: e.track });
    return pc;
  }

  #send(to, data) { this.signaling.request('meshSignal', { to, data }).catch(() => {}); }

  async #offerTo(remoteId) {
    const pc = this.#peer(remoteId);
    await pc.setLocalDescription(await pc.createOffer());
    this.#send(remoteId, { sdp: pc.localDescription });
  }

  #onSignal(from, msg) {
    // Handle one peer's messages strictly in order: an ICE candidate must not overtake the offer before it.
    const prev = this.chain.get(from) ?? Promise.resolve();
    this.chain.set(from, prev.then(() => this.#handle(from, msg)).catch(() => {}));
  }

  async #handle(from, { sdp, candidate }) {
    if (sdp?.type === 'offer') {
      const pc = this.#peer(from);
      await pc.setRemoteDescription(sdp);
      await pc.setLocalDescription(await pc.createAnswer());
      this.#send(from, { sdp: pc.localDescription });
    } else if (sdp?.type === 'answer') {
      await this.pcs.get(from)?.setRemoteDescription(sdp);
    } else if (candidate) {
      await this.pcs.get(from)?.addIceCandidate(candidate).catch(() => {});
    }
  }

  async stats() { return summarizeStats(await Promise.all([...this.pcs.values()].map((pc) => pc.getStats()))); }

  close() { for (const pc of this.pcs.values()) pc.close(); this.signaling?.close(); }
}
