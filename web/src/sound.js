// Recorded CC0 sounds, see assets/sfx/LICENSE.txt
import rightUrl from './assets/sfx/right.m4a';
import wrongUrl from './assets/sfx/wrong.m4a';
import driveUrl from './assets/sfx/drive.m4a';

const MUTE_KEY = 'ghabooli.mute';
let muted = localStorage.getItem(MUTE_KEY) === '1';
export const isMuted = () => muted;
export const toggleMute = () => { muted = !muted; localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); return muted; };

const clips = {};
const play = (url, vol) => () => {
  if (muted) return;
  const a = (clips[url] ??= Object.assign(new Audio(url), { preload: 'auto' }));
  a.volume = vol;
  a.currentTime = 0;
  a.play().catch(() => {}); // blocked autoplay or no audio: stay silent
};

export const right = play(rightUrl, .7);
export const wrong = play(wrongUrl, .5);
export const engine = play(driveUrl, .6);
