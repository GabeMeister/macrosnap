import { isPasscode, read, refuse, send, signInCookie, take, visitor, type Env } from '../../server/access.ts';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const no = refuse(request, env);
  if (no) return no;
  // Nobody gets to guess the passcode all day.
  if (!await take(env, `login ${visitor(request, env)}`, 20)) return send(429, { error: 'too many tries' });
  const typed = (await read(request))?.toString().slice(0, 100) ?? '';
  return isPasscode(typed, env) ? send(200, { ok: true }, { 'set-cookie': signInCookie(env) }) : send(401, { error: 'wrong passcode' });
};
