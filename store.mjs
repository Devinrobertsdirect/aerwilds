// Keeps people's hearths on disk, one small file each. Written beside the old copy and then swapped in, so a power cut never leaves half a file.
import { mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { cleanBase } from './shared/hearth.mjs';
export const isKey = k => typeof k === 'string' && /^[0-9a-f]{32}$/.test(k);
export class Store {
  constructor(dir, max = 2000) { this.dir = dir; this.max = max; mkdirSync(dir, { recursive: true }); this.count = readdirSync(dir).filter(f => f.endsWith('.json')).length; }
  file(key) { return join(this.dir, key + '.json'); }
  newKey() { return randomBytes(16).toString('hex'); }
  get(key) {
    if (!isKey(key)) return null; const f = this.file(key); if (!existsSync(f)) return null;
    try { return cleanBase(JSON.parse(readFileSync(f, 'utf8'))); }
    catch (e) { const bad = f + '.damaged-' + Date.now(); console.error(`A saved hearth could not be read. It is kept as ${bad}:`, e.message); try { renameSync(f, bad); this.count--; } catch {} return null; }
  }
  put(key, base) {
    if (!isKey(key)) return false; const f = this.file(key), fresh = !existsSync(f); if (fresh && this.count >= this.max) return false;
    try { const t = f + '.new'; writeFileSync(t, JSON.stringify(base), { flush: true }); renameSync(t, f); if (fresh) this.count++; return true; } catch (e) { console.error('A hearth could not be saved:', e.message); return false; }
  }
}
