/** Tiny request/response + notification layer over one WebSocket. */
export async function openSignaling(handlers) {
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = () => reject(new Error('signaling connection failed')); });
  const pending = new Map();
  let nextId = 1;
  ws.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.id) {
      const p = pending.get(msg.id); pending.delete(msg.id);
      return msg.ok ? p.resolve(msg.data) : p.reject(new Error(msg.error));
    }
    handlers[msg.type]?.(msg.data);
  };
  return {
    request: (type, data) => new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, type, data }));
    }),
    close: () => ws.close(),
  };
}

/** Sum the numbers we care about out of one or more RTCStatsReports. */
export function summarizeStats(reports) {
  const s = { outStreams: 0, bytesSent: 0, framesEncoded: 0, inStreams: 0, bytesReceived: 0, framesDecoded: 0, framesDropped: 0, limited: [] };
  for (const report of reports) {
    for (const r of report.values()) {
      if (r.type === 'outbound-rtp' && r.kind === 'video') {
        s.outStreams++; s.bytesSent += r.bytesSent; s.framesEncoded += r.framesEncoded ?? 0;
        if (r.qualityLimitationReason && r.qualityLimitationReason !== 'none') s.limited.push(r.qualityLimitationReason);
      } else if (r.type === 'inbound-rtp' && r.kind === 'video' && r.ssrc !== 1234) { // ssrc 1234 = mediasoup-client's bandwidth "probator" stream, not a participant
        s.inStreams++; s.bytesReceived += r.bytesReceived; s.framesDecoded += r.framesDecoded ?? 0; s.framesDropped += r.framesDropped ?? 0;
      }
    }
  }
  return s;
}
