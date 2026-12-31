// Decides who may use the site, and how often.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export type Env = { DB: D1Database; PASSCODE?: string; MAX_SCANS_PER_DAY?: string };

const MAX_BYTES = 4_000_000, YEAR = 31_536_000, COOKIE = '__Host-macrosnap';
const hash = (s: string) => createHash('sha256').update(s).digest();
const same = (a: string, b: string) => timingSafeEqual(hash(a), hash(b));
const sign = (env: Env, text: string) => createHmac('sha256', env.PASSCODE!).update(text).digest('hex');

export const send = (status: number, body: object, headers = {}) => Response.json(body, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers } });

/** Turns away requests that other websites send on the user's behalf, or returns null. */
export function refuse(req: Request, env: Env): Response | null {
  if (req.headers.get('origin') !== new URL(req.url).origin) return send(403, { error: 'wrong origin' });
  if ((env.PASSCODE ?? '').length < 12) { console.error('PASSCODE is missing. Run setup first.'); return send(500, { error: 'not set up' }); }
  return null;
}

// The browser keeps this instead of the passcode. Changing the passcode signs everyone out.
const session = (env: Env) => sign(env, 'session');
export const isPasscode = (typed: string, env: Env) => same(typed.trim().toLowerCase(), env.PASSCODE!);
export const signInCookie = (env: Env) => `${COOKIE}=${session(env)}; Path=/; Max-Age=${YEAR}; Secure; HttpOnly; SameSite=Strict`;
export function isSignedIn(req: Request, env: Env) {
  const cookie = req.headers.get('cookie')?.split(/;\s*/).find(c => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? '';
  return same(cookie, session(env));
}

/** A name for a visitor that doesn't store their address. */
export const visitor = (req: Request, env: Env) => sign(env, `visitor ${req.headers.get('cf-connecting-ip') ?? 'local'}`).slice(0, 32);

/** Counts one use, or returns false when today's limit (UTC) is reached. */
export async function take(env: Env, name: string, limit: number): Promise<boolean> {
  const day = new Date().toISOString().slice(0, 10);
  const [, result] = await env.DB.batch([
    env.DB.prepare('DELETE FROM uses WHERE day < ?').bind(day),
    env.DB.prepare('INSERT INTO uses (name, day, used) VALUES (?1, ?2, 1) ON CONFLICT (name) DO UPDATE SET used = used + 1 WHERE used < ?3 RETURNING used').bind(name, day, limit),
  ]);
  return result!.results.length > 0;
}

/** Reads the request, but gives up as soon as it's too big. */
export async function read(req: Request): Promise<Buffer | null> {
  const chunks: Uint8Array[] = []; let size = 0;
  for await (const c of (req.body ?? []) as AsyncIterable<Uint8Array>) { size += c.length; if (size > MAX_BYTES) return null; chunks.push(c); }
  return Buffer.concat(chunks);
}
