import http from 'node:http';
import { URL } from 'node:url';
import express from 'express';
import { WebSocketServer } from 'ws';
import { getLocalIPv4Addresses, loadConfig, type ServerConfig } from './config.js';
import { startLanDiscovery, type DiscoveryHandle } from './discovery.js';
import { ClassroomHub } from './hub.js';
import { createApiRouter, isTeacherAuthorized } from './routes.js';
import { AnnouncementStore } from './store.js';

export interface RunningServer {
  httpServer: http.Server;
  hub: ClassroomHub;
  store: AnnouncementStore;
  config: ServerConfig;
  port: number;
  close: () => Promise<void>;
}

export async function startServer(overrides: Partial<ServerConfig> = {}): Promise<RunningServer> {
  const config = loadConfig(overrides);
  const store = new AnnouncementStore(config.dataDir);
  const hub = new ClassroomHub(store, config);

  const app = express();
  app.use(express.json({ limit: '256kb' }));
  app.use('/api', createApiRouter(hub, store, config));
  app.use(express.static(config.publicDir));

  const httpServer = http.createServer(app);

  const studentWss = new WebSocketServer({ noServer: true });
  const teacherWss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (req, socket, head) => {
    const parsed = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);

    if (parsed.pathname === '/ws/student') {
      studentWss.handleUpgrade(req, socket, head, (ws) => {
        hub.handleStudentConnection(ws, req);
      });
      return;
    }

    if (parsed.pathname === '/ws/teacher') {
      const password = parsed.searchParams.get('password') ?? parsed.searchParams.get('pin') ?? undefined;
      const authorized = isTeacherAuthorized(
        {
          socket: req.socket,
          headers: req.headers,
          query: password ? { password } : undefined,
        },
        config
      );

      if (!authorized) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }

      teacherWss.handleUpgrade(req, socket, head, (ws) => {
        hub.handleTeacherConnection(ws, req);
      });
      return;
    }

    socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
    socket.destroy();
  });

  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(config.port, config.host, () => {
      httpServer.off('error', reject);
      resolve();
    });
  });

  const address = httpServer.address();
  const actualPort = typeof address === 'object' && address ? address.port : config.port;

  let discovery: DiscoveryHandle | null = null;
  if (config.enableDiscovery) {
    try {
      discovery = await startLanDiscovery({
        discoveryPort: config.discoveryPort,
        httpPort: actualPort,
      });
    } catch {
      console.warn('[server] Continuing without UDP LAN discovery (students can use explicit serverUrl).');
    }
  }

  const close = async () => {
    hub.close();
    studentWss.close();
    teacherWss.close();
    if (discovery) {
      await discovery.close();
    }
    await new Promise<void>((resolve) => {
      httpServer.close(() => resolve());
    });
  };

  return {
    httpServer,
    hub,
    store,
    config,
    port: actualPort,
    close,
  };
}

// Run directly when executed as main entry point
const isMain =
  process.argv[1] &&
  (process.argv[1].endsWith('index.ts') || process.argv[1].endsWith('index.js'));

if (isMain) {
  startServer()
    .then((running) => {
      const ips = getLocalIPv4Addresses();
      console.log('');
      console.log('====================================================');
      console.log('  Segel-Bot Teacher Server is running!');
      console.log('====================================================');
      console.log(`  Local Dashboard : http://localhost:${running.port}`);
      for (const ip of ips) {
        console.log(`  LAN Dashboard   : http://${ip}:${running.port}`);
      }
      console.log(`  Teacher Password: ${running.config.teacherPassword}`);
      if (running.config.enableDiscovery) {
        console.log(`  LAN Discovery   : UDP port ${running.config.discoveryPort}`);
      }
      console.log('====================================================');
      console.log('');

      const shutdown = async () => {
        console.log('\nShutting down Segel-Bot server...');
        await running.close();
        process.exit(0);
      };

      process.on('SIGINT', shutdown);
      process.on('SIGTERM', shutdown);
    })
    .catch((err) => {
      console.error('Failed to start Segel-Bot server:', err);
      process.exit(1);
    });
}
