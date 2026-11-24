// Server component: runs inside the web container and calls the API container over the private Docker network.
export const dynamic = 'force-dynamic';

export default async function Home() {
  const api = process.env.API_URL ?? 'http://api:3001';
  let health: { status: string; dbTime?: string; visits?: number } = { status: 'unreachable' };
  try {
    const res = await fetch(`${api}/api/health`, { cache: 'no-store' });
    health = await res.json();
  } catch {
    /* api down: show it on the page instead of crashing */
  }
  return (
    <main>
      <h1>Next.js + NestJS + Postgres + mediasoup</h1>
      <p>API status: <strong data-testid="status">{health.status}</strong></p>
      <p>Database time: <code>{health.dbTime ?? 'n/a'}</code> · visits: <code>{health.visits ?? 'n/a'}</code></p>
      <p><a style={{ color: '#3ddc97' }} href={process.env.NEXT_PUBLIC_CALL_URL ?? 'https://call.localhost:8443'}>Join a video call</a></p>
    </main>
  );
}
