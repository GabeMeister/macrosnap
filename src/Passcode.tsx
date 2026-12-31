import { useState, type FormEvent } from 'react';
import { signIn } from './scan';

const installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const iPhone = /iPhone|iPad/.test(navigator.userAgent);

export function Passcode() {
  const [problem, setProblem] = useState<string | null>(null), [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setProblem(null);
    setProblem(await signIn(String(new FormData(e.currentTarget).get('passcode'))));
    setBusy(false);
  }
  return (
    <main className="passcode">
      <img src="/icon-192.png" width={96} height={96} alt="" />
      <h1>MacroSnap</h1>
      {/* An iPhone keeps the installed app's photos apart from Safari's, so install first. */}
      {iPhone && !installed && <p className="tip">Tap Share, then Add to Home Screen. Open MacroSnap from there before you start, because photos taken in Safari stay in Safari.</p>}
      <form onSubmit={submit}>
        <input type="text" name="username" autoComplete="username" value="macrosnap" readOnly hidden />
        <input type="password" name="passcode" aria-label="Passcode" placeholder="Passcode" autoComplete="current-password" autoCapitalize="none" required />
        <button className="pill" disabled={busy}>Open</button>
      </form>
      <p className="problem" role="alert">{problem}</p>
    </main>
  );
}
