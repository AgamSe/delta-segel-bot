import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface ServerConfig {
  host: string;
  port: number;
  discoveryPort: number;
  enableDiscovery: boolean;
  dataDir: string;
  publicDir: string;
  teacherPin: string;
  allowLocalhostNoAuth: boolean;
}

function loadOrCreatePin(dataDir: string): string {
  if (process.env.TEACHER_PIN && process.env.TEACHER_PIN.trim().length > 0) {
    return process.env.TEACHER_PIN.trim();
  }

  fs.mkdirSync(dataDir, { recursive: true });
  const pinFile = path.join(dataDir, 'teacher-pin.txt');
  if (fs.existsSync(pinFile)) {
    const existing = fs.readFileSync(pinFile, 'utf8').trim();
    if (existing.length > 0) {
      return existing;
    }
  }

  const generated = String(crypto.randomInt(100000, 999999));
  fs.writeFileSync(pinFile, `${generated}\n`, 'utf8');
  return generated;
}

export function loadConfig(overrides: Partial<ServerConfig> = {}): ServerConfig {
  const serverRoot = path.resolve(__dirname, '..');
  const dataDir = overrides.dataDir ?? process.env.DATA_DIR ?? path.join(serverRoot, 'data');
  const publicDir = overrides.publicDir ?? path.join(serverRoot, 'public');

  return {
    host: overrides.host ?? process.env.HOST ?? '0.0.0.0',
    port: overrides.port ?? Number(process.env.PORT ?? 3847),
    discoveryPort: overrides.discoveryPort ?? Number(process.env.DISCOVERY_PORT ?? 3848),
    enableDiscovery: overrides.enableDiscovery ?? process.env.ENABLE_DISCOVERY !== 'false',
    dataDir,
    publicDir,
    teacherPin: overrides.teacherPin ?? loadOrCreatePin(dataDir),
    allowLocalhostNoAuth:
      overrides.allowLocalhostNoAuth ?? process.env.ALLOW_LOCALHOST_NO_AUTH !== 'false',
  };
}

export function getLocalIPv4Addresses(): string[] {
  const interfaces = os.networkInterfaces();
  const addresses: string[] = [];

  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const iface of entries) {
      if (iface.family === 'IPv4' && !iface.internal) {
        addresses.push(iface.address);
      }
    }
  }

  return addresses.length > 0 ? addresses : ['127.0.0.1'];
}

export function isLocalhostIp(ip: string | undefined): boolean {
  if (!ip) return false;
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
}
