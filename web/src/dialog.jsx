// The app's own confirm box: ask(text, labels) resolves true or false.
import { useEffect, useRef, useState } from 'react';

let show = null;
export const ask = (text, { title, ok = 'باشه', cancel = 'نه', danger = false } = {}) =>
  new Promise((res) => (show ? show({ text, title, ok, cancel, danger, res }) : res(confirm(text))));

export function Dialogs() {
  const [d, setD] = useState(null);
  const ref = useRef(null), okBtn = useRef(null);
  useEffect(() => { show = setD; return () => { show = null; }; }, []);
  useEffect(() => { if (d) { ref.current.showModal(); okBtn.current?.focus(); } }, [d]);
  if (!d) return null;
  const close = (v) => { ref.current.close(); setD(null); d.res(v); };
  return (
    <dialog ref={ref} className="ask" aria-labelledby="ask-t" aria-describedby="ask-d"
      onCancel={(e) => { e.preventDefault(); close(false); }} onClick={(e) => e.target === ref.current && close(false)}>
      <div className="ask-in">
        {d.title && <h2 id="ask-t">{d.title}</h2>}
        <p id="ask-d">{d.text}</p>
        <div className="ask-row">
          <md-filled-tonal-button onClick={() => close(false)}>{d.cancel}</md-filled-tonal-button>
          <md-filled-button ref={okBtn} class={d.danger ? 'danger' : ''} onClick={() => close(true)}>{d.ok}</md-filled-button>
        </div>
      </div>
    </dialog>
  );
}
