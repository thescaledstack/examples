import { useEffect, useRef, useState } from 'react';
import { SfuClient } from './sfu.js';
import { MeshClient } from './mesh.js';

const params = new URLSearchParams(location.search);
const ROOM = params.get('room') ?? 'demo';
const MODE = params.get('mode') === 'mesh' ? 'mesh' : 'sfu';

function Tile({ stream, label, muted }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.srcObject = stream; }, [stream]);
  return (
    <figure className="tile">
      <video ref={ref} autoPlay playsInline muted={muted} />
      <figcaption>{label}</figcaption>
    </figure>
  );
}

export default function App() {
  const [local, setLocal] = useState(null);
  const [remotes, setRemotes] = useState({}); // peerId -> MediaStream
  const [state, setState] = useState('idle');
  const [error, setError] = useState('');
  const client = useRef(null);

  async function join() {
    setState('joining');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: { width: 640, height: 480, frameRate: 30 } });
      setLocal(stream);
      const onRemote = ({ peerId, track }) => setRemotes((r) => {
        const s = r[peerId] ?? new MediaStream();
        s.addTrack(track);
        return { ...r, [peerId]: s };
      });
      const onRemoteGone = (peerId) => setRemotes(({ [peerId]: _gone, ...rest }) => rest);
      const c = MODE === 'mesh' ? new MeshClient({ roomId: ROOM, onRemote, onRemoteGone }) : new SfuClient({ roomId: ROOM, onRemote, onRemoteGone });
      client.current = c;
      await c.join(stream);
      if (c.mode === 'sfu') await c.publish(stream);
      window.__call = { mode: c.mode, peerId: c.peerId, stats: () => c.stats() }; // read by test/e2e.mjs and bench/bench.mjs
      setState('joined');
    } catch (e) {
      setError(e.message); setState('idle');
    }
  }

  function leave() {
    client.current?.close();
    local?.getTracks().forEach((t) => t.stop());
    setLocal(null); setRemotes({}); setState('idle');
  }

  useEffect(() => { if (params.get('auto') === '1') join(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const peers = Object.entries(remotes);
  return (
    <main>
      <header>
        <h1>mediasoup demo <span className="badge">{MODE.toUpperCase()}</span> <span className="badge">room: {ROOM}</span></h1>
        {state === 'joined'
          ? <button onClick={leave}>Leave</button>
          : <button onClick={join} disabled={state === 'joining'}>{state === 'joining' ? 'Joining…' : 'Join call'}</button>}
      </header>
      {error && <p className="error">{error}</p>}
      <section className="grid" data-count={peers.length + (local ? 1 : 0)}>
        {local && <Tile stream={local} label="You" muted />}
        {peers.map(([id, stream]) => <Tile key={id} stream={stream} label={id} />)}
      </section>
    </main>
  );
}
