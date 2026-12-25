// server/worker.js in the local Cloudflare runtime.
import fs from 'node:fs';
import path from 'node:path';
import { unstable_dev } from 'wrangler';

const ROOT = path.join(import.meta.dirname, '..');

// silence: milliseconds after which one not heard from is taken for gone, when somebody asks
export function startRoomServer({ silence } = {}) {
  fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });      // wrangler needs the folder, not the game
  return unstable_dev(path.join(ROOT, 'server/worker.js'), {
    config: path.join(ROOT, 'wrangler.jsonc'),
    logLevel: 'error',
    ...(silence && { vars: { SILENCE_MS: String(silence) } }),
    experimental: { disableExperimentalWarning: true },
  });
}
