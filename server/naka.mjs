// The platform side of this server: who a launch token belongs to, and the result of each match, delivered once and kept
// on disk until it has arrived. The talking itself is the game kit's own file (naka-platform.ts, copied unchanged).
import fs from 'node:fs';
import { createNakaPlatform, fileResultStore } from './naka-platform.ts';

/** @returns {null | { platform: ReturnType<typeof createNakaPlatform>, deliver: (r: any) => Promise<void> }} null when PLATFORM is not naka */
export function fromEnv(env = process.env, log = console.log) {
  if (env.PLATFORM !== 'naka') return null; const apiUrl = env.NAKA_API_URL, serverKey = env.NAKA_SERVER_KEY; if (!apiUrl || !serverKey) throw new Error('PLATFORM=naka needs NAKA_API_URL and NAKA_SERVER_KEY');
  const file = env.NAKA_PENDING_FILE || '.naka-pending.json', desk = file.replace(/\.json$/, '') + '-sending.json', platform = createNakaPlatform({ apiUrl, serverKey, store: fileResultStore(file, fs), log, ...(env.NAKA_RETRY_MS ? { retryDelaysMs: env.NAKA_RETRY_MS.split(',').map(Number) } : {}) });
  // the kit stores a result only after its retries fail; this list covers the seconds before that, so a restart in between loses nothing
  const read = () => { try { return JSON.parse(fs.readFileSync(desk, 'utf8')); } catch { return []; } }, write = (l) => { fs.writeFileSync(desk + '.new', JSON.stringify(l)); fs.renameSync(desk + '.new', desk); };
  const deliver = async (r) => {
    try { write([...read().filter((q) => q.sessionId !== r.sessionId), r]); } catch (e) { log('[naka] cannot write ' + desk + ': ' + e.message); } let o;
    try { o = await platform.reportResult(r); log(`[naka] result of ${r.sessionId}: ${o.delivered ? (o.replayed ? 'already there' : 'delivered') : 'kept for later'}`); } catch (e) { log(`[naka] result of ${r.sessionId} REFUSED: ${e.message}`); }
    try { write(read().filter((q) => q.sessionId !== r.sessionId)); } catch { /* it will be sent again after a restart, which is safe */ }
  };
  const flush = () => platform.flushPending().then((n) => n && log(`[naka] ${n} kept result(s) delivered`)).catch((e) => log('[naka] ' + e.message)); for (const r of read()) void deliver(r); void flush(); setInterval(flush, +(env.NAKA_FLUSH_MS || 60000)).unref();
  return { platform, deliver };
}
