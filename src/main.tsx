import { createRoot } from 'react-dom/client';
import { App } from './App';
import { loadMeals } from './meals';
import './style.css';

if (import.meta.env.PROD) void navigator.serviceWorker?.register('/sw.js').catch(() => { /* works without it, just not offline */ });
// iPhones only show a button being pressed when the page listens for touches.
document.addEventListener('touchstart', () => {}, { passive: true });

const root = createRoot(document.getElementById('root')!);
loadMeals().then(() => root.render(<App />), () => root.render(<main className="passcode"><p>MacroSnap can't save photos in this browser. Turn off private browsing and try again.</p></main>));
