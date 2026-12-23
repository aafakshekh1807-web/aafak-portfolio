import { useSyncExternalStore } from 'react';

/** Pages arrive drawn, so on a slow connection people type before React is awake. This keeps those answers and hands them over. */
type Box = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
const isBox = (x: unknown): x is Box => (x instanceof HTMLInputElement && !['checkbox', 'radio', 'file'].includes(x.type)) || x instanceof HTMLTextAreaElement || x instanceof HTMLSelectElement;
const typed = new Map<Box, string>(), note = (e: Event) => { if (isBox(e.target)) typed.set(e.target, e.target.value); };

export function watchEarly(root: HTMLElement) {
  for (const el of root.querySelectorAll('input, textarea, select')) {
    if (!isBox(el)) continue;
    const drawn = el instanceof HTMLSelectElement ? ([...el.options].find((o) => o.defaultSelected) ?? el.options[0])?.value ?? '' : el.defaultValue;
    if (el.value !== drawn) typed.set(el, el.value);
  }
  root.addEventListener('input', note, true);
}
export async function handOver(root: HTMLElement) {
  root.removeEventListener('input', note, true);
  // Devices without live 3D redraw the top of the page once, so look the box up again by its id.
  await new Promise((r) => setTimeout(r));
  for (const [old, value] of typed) {
    const el = old.isConnected ? old : old.id ? document.getElementById(old.id) : null; if (!isBox(el)) continue;
    // Set the value past React's own bookkeeping, so it sees a change and stores it like any typed answer.
    const kind = el instanceof HTMLSelectElement ? HTMLSelectElement : el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement, put = Object.getOwnPropertyDescriptor(kind.prototype, 'value')!.set!;
    put.call(el, value); (el as { _valueTracker?: { setValue(v: string): void } })._valueTracker?.setValue(`${value} `);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
    await new Promise((r) => setTimeout(r));
  }
  typed.clear();
}
const never = () => () => {};
/** False in the page the server draws, true once React runs. Use it to hold back a submit button that could not work yet. */
export const useAwake = () => useSyncExternalStore(never, () => true, () => false);
