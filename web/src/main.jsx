import { createRoot } from 'react-dom/client';
import '@material/web/button/filled-button.js';
import '@material/web/button/filled-tonal-button.js';
import '@material/web/button/outlined-button.js';
import '@material/web/iconbutton/icon-button.js';
import '@material/web/ripple/ripple.js';
import '@material/web/focus/md-focus-ring.js';
import './style.css';
import App from './App.jsx';
import { isApp, startApp } from './native.js';

createRoot(document.getElementById('root')).render(<App />);
startApp();

// offline + installable; only in the built site, so dev keeps hot reload
// (the Android app already has every file inside it)
if (import.meta.env.PROD && !isApp && 'serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js'));
