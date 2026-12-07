import dgram from 'node:dgram';
import os from 'node:os';

export const DISCOVERY_REQUEST = 'SEGEL_BOT_DISCOVER';

export interface DiscoveryHandle {
  close: () => Promise<void>;
}

export function startLanDiscovery(params: {
  discoveryPort: number;
  httpPort: number;
}): Promise<DiscoveryHandle> {
  return new Promise((resolve, reject) => {
    const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });

    socket.on('error', (err) => {
      console.warn(`[discovery] UDP discovery warning on port ${params.discoveryPort}:`, err.message);
      try {
        socket.close();
      } catch {
        // ignore
      }
      reject(err);
    });

    socket.on('message', (msg, rinfo) => {
      const text = msg.toString('utf8').trim();
      if (text !== DISCOVERY_REQUEST) return;

      const reply = JSON.stringify({
        service: 'segel-bot',
        port: params.httpPort,
        hostname: os.hostname(),
      });
      const buf = Buffer.from(reply, 'utf8');
      socket.send(buf, 0, buf.length, rinfo.port, rinfo.address, (err) => {
        if (err) {
          console.warn('[discovery] Failed to reply to discovery packet:', err.message);
        }
      });
    });

    socket.bind(params.discoveryPort, () => {
      try {
        socket.setBroadcast(true);
      } catch {
        // ignore if OS disallows
      }
      resolve({
        close: () =>
          new Promise<void>((res) => {
            socket.close(() => res());
          }),
      });
    });
  });
}
