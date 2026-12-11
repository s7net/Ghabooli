import { createRoot } from 'react-dom/client';
import '@material/web/button/filled-button.js';
import '@material/web/button/filled-tonal-button.js';
import '@material/web/button/outlined-button.js';
import '@material/web/iconbutton/icon-button.js';
import '@material/web/ripple/ripple.js';
import '@material/web/focus/md-focus-ring.js';
import './style.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(<App />);

// offline + installable; only in the built site, so dev keeps hot reload
if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js'));
