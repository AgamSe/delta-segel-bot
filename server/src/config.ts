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
  teacherPassword: string;
  allowLocalhostNoAuth: boolean;
}

function generateStrongPassword(length = 12): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%^&*-_=+?';
  const all = upper + lower + digits + symbols;

  const chars: string[] = [
    upper[crypto.randomInt(upper.length)],
    lower[crypto.randomInt(lower.length)],
    digits[crypto.randomInt(digits.length)],
    symbols[crypto.randomInt(symbols.length)],
  ];
  while (chars.length < length) {
    chars.push(all[crypto.randomInt(all.length)]);
  }
  // Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

function loadOrCreatePassword(dataDir: string): string {
  const envPass = process.env.TEACHER_PASSWORD ?? process.env.TEACHER_PIN;
  if (envPass && envPass.trim().length > 0) {
    return envPass.trim();
  }

  const passwordFileEnv = process.env.TEACHER_PASSWORD_FILE;
  if (passwordFileEnv && fs.existsSync(passwordFileEnv)) {
    const fromFile = fs.readFileSync(passwordFileEnv, 'utf8').trim();
    if (fromFile.length > 0) return fromFile;
  }

  fs.mkdirSync(dataDir, { recursive: true });
  const passFile = path.join(dataDir, 'teacher-password.txt');
  if (fs.existsSync(passFile)) {
    const existing = fs.readFileSync(passFile, 'utf8').trim();
    if (existing.length > 0) {
      return existing;
    }
  }

  const generated = generateStrongPassword(12);
  fs.writeFileSync(passFile, `${generated}\n`, 'utf8');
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
    teacherPassword: overrides.teacherPassword ?? loadOrCreatePassword(dataDir),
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
