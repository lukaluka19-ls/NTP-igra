// server/worker.js in the local Cloudflare runtime.
import fs from 'node:fs';
import path from 'node:path';
import { unstable_dev } from 'wrangler';

const ROOT = path.join(import.meta.dirname, '..');

export function startRoomServer() {
  fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });      // wrangler needs the folder, not the game
  return unstable_dev(path.join(ROOT, 'server/worker.js'), {
    config: path.join(ROOT, 'wrangler.jsonc'),
    logLevel: 'error',
    experimental: { disableExperimentalWarning: true },
  });
}
