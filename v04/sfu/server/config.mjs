import os from 'node:os';

const env = process.env;

export const config = {
  port: Number(env.PORT ?? 3000),
  // The address mediasoup binds to. On a VPS behind NAT or a cloud firewall this is the private IP...
  listenIp: env.LISTEN_IP ?? '127.0.0.1',
  // ...and this is the PUBLIC IP that browsers must be told to connect to (goes into the ICE candidates).
  announcedAddress: env.ANNOUNCED_ADDRESS || undefined,
  // UDP/TCP ports mediasoup may pick from, one per WebRtcTransport. Open exactly this range in the firewall.
  portRange: { min: Number(env.RTC_MIN_PORT ?? 40000), max: Number(env.RTC_MAX_PORT ?? 40100) },
  // Optional single-port mode: every transport shares ONE port (UDP + TCP) instead of using the range.
  webRtcServerPort: env.WEBRTC_SERVER_PORT ? Number(env.WEBRTC_SERVER_PORT) : undefined,
  numWorkers: Number(env.NUM_WORKERS ?? os.availableParallelism()),
  mediaCodecs: [
    { kind: 'audio', mimeType: 'audio/opus', clockRate: 48000, channels: 2 },
    { kind: 'video', mimeType: 'video/VP8', clockRate: 90000, parameters: { 'x-google-start-bitrate': 1000 } },
    { kind: 'video', mimeType: 'video/H264', clockRate: 90000, parameters: { 'packetization-mode': 1, 'profile-level-id': '42e01f', 'level-asymmetry-allowed': 1 } },
  ],
};
