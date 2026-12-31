// Makes the passcode that unlocks the site. Run it again to see the passcode.
import { randomInt } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const file = new URL('../.dev.vars', import.meta.url);
const old = existsSync(file) ? readFileSync(file, 'utf8') : '';
// No letters or digits that look alike.
const letters = 'abcdefghjkmnpqrstuvwxyz23456789';
const part = () => Array.from({ length: 4 }, () => letters[randomInt(letters.length)]).join('');
const passcode = old.match(/^PASSCODE=(.{12,})$/m)?.[1] ?? [part(), part(), part()].join('-');

let next = old.match(/^PASSCODE=.{12,}$/m) ? old : `${old.replace(/^PASSCODE=.*\n?/m, '').replace(/([^\n])$/, '$1\n')}PASSCODE=${passcode}\n`;
if (!/^ANTHROPIC_API_KEY=/m.test(next)) next = `${next.replace(/([^\n])$/, '$1\n')}ANTHROPIC_API_KEY=\n`;
if (next !== old) writeFileSync(file, next, { mode: 0o600 });
console.log(`Passcode: ${passcode}`);
if (/^ANTHROPIC_API_KEY=\s*$/m.test(next)) console.log('Now put your Anthropic API key in .dev.vars.');
