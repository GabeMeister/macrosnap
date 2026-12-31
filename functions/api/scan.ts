import { isSignedIn, read, refuse, send, take, type Env } from '../../server/access.ts';
import { measure } from '../../server/scan.ts';
import { see } from '../../server/see.ts';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const no = refuse(request, env);
  if (no) return no;
  // Every scan costs money, so only someone with the passcode may ask for one.
  if (!isSignedIn(request, env)) return send(401, { error: 'signed out' });
  const jpeg = await read(request);
  if (!jpeg) return send(413, { error: 'photo too large' });
  if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) return send(400, { error: 'not a JPEG' });
  // A daily cap limits the bill if the passcode ever leaks.
  if (!await take(env, 'scans', Number(env.MAX_SCANS_PER_DAY) || 200)) return send(429, { error: 'daily limit reached' });
  const start = Date.now();
  try {
    const items = await measure(await see(jpeg));
    console.log(`${items.length} items in ${Date.now() - start} ms`);
    return send(200, { items });
  } catch (e) {
    console.error('scan failed:', e instanceof Error ? e.message : e);
    return send(502, { error: 'scan failed' });
  }
};
