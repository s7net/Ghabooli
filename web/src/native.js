// What changes when the app runs as the Android app (Capacitor) instead of in a browser.
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { SplashScreen } from '@capacitor/splash-screen';

export const isApp = Capacitor.isNativePlatform();
// links people share must point at the website, not at the app's own https://localhost
export const SITE = isApp ? 'https://ghabooli.pages.dev' : location.origin;

export function startApp() {
  if (!isApp) return;
  document.documentElement.classList.add('in-app');
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const bars = () => SystemBars.setStyle({ style: dark.matches ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
  bars(); dark.addEventListener('change', bars);
  // Android back: close an open dialog or sheet first, then go back a screen, and leave the app from home
  App.addListener('backButton', () => {
    const dlg = document.querySelector('dialog[open]');
    if (dlg) return dlg.dispatchEvent(new Event('cancel', { cancelable: true }));
    const close = document.querySelector('.x-sheet [aria-label="بستن"], .x-sheet .x-close');
    if (close) return close.click();
    if (location.pathname === '/') return App.exitApp();
    history.back();
  });
  requestAnimationFrame(() => SplashScreen.hide().catch(() => {}));
}

export function buzz(ok) {
  if (!isApp) return navigator.vibrate?.(ok ? 12 : [40, 50, 40]);
  (ok ? Haptics.impact({ style: ImpactStyle.Light }) : Haptics.notification({ type: NotificationType.Error })).catch(() => {});
}

// text: the share sheet. Returns '' when shared (or closed), 'کپی شد' when it fell back to the clipboard.
export async function shareText(text) {
  try {
    if (isApp) { await Share.share({ text }); return ''; }
    if (navigator.share) { await navigator.share({ text }); return ''; }
    await navigator.clipboard.writeText(text); return 'کپی شد';
  } catch { return ''; } // closed the share sheet
}

// a file: the app writes it to its cache and opens the share sheet (WebView can't download);
// the browser shares it where it can and downloads it otherwise. Returns 'shared', 'saved' or '' (closed).
export async function shareFile(blob, name, title) {
  if (isApp) {
    const data = await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(blob); });
    const { uri } = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache });
    try { await Share.share({ title, files: [uri] }); return 'shared'; } catch { return ''; }
  }
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title }); return 'shared'; }
    catch (e) { if (e.name === 'AbortError') return ''; }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return 'saved';
}
