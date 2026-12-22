import { trackSchema } from '@assignart/shared';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { Button, Field, Notice } from '../components/ui.tsx';
import { api, ApiError } from '../lib/api.ts';
import { gsap, reducedMotion } from '../lib/motion.ts';
import { chatLink, useSite } from '../lib/site.ts';
import { getAccess, setAccess } from './access.ts';
import { OrderView } from './OrderView.tsx';

export function TrackPage() {
  const { data: site } = useSite(), [params] = useSearchParams(), asked = params.get('ref')?.toUpperCase() ?? '';
  const [access, open] = useState(() => { const a = getAccess(); return a && (!asked || a.ref === asked) ? a : null; });
  const [ref, setRef] = useState(asked), [phone, setPhone] = useState(''), [errors, setErrors] = useState<Record<string, string>>({}), [fail, setFail] = useState(''), [busy, setBusy] = useState(false);
  const leave = useCallback(() => { setAccess(null); open(null); }, []);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setFail('');
    const r = trackSchema.safeParse({ ref, phone });
    if (!r.success) { setErrors(Object.fromEntries(r.error.issues.map((i) => [i.path.join('.'), i.message]))); return; }
    setErrors({}); setBusy(true);
    try { const a = await api<{ ref: string; accessToken: string }>('/track', { body: r.data }), v = { ref: a.ref, token: a.accessToken }; setAccess(v); open(v); scrollTo(0, 0); }
    catch (x) { setFail((x as ApiError).message); }
    setBusy(false);
  };
  if (access) return <OrderView access={access} onLost={leave}>{() => <button type="button" className="mb-5 font-semibold underline underline-offset-4" onClick={leave}>Open a different order</button>}</OrderView>;
  return (
    <div className="min-h-svh bg-sky"><div className="wrap grid items-center gap-10 pb-24 pt-32 lg:grid-cols-[1fr_27rem] lg:pt-40">
      <div><h1 className="h-page">Where is my file?</h1><p className="lead mt-5 max-w-[42ch]">Check the status, answer a quotation, pay or ask to change your address.</p><img src="/img/obj-plane.webp" alt="" width={900} height={760} className="bob mt-2 hidden w-80 lg:block" /></div>
      <form noValidate onSubmit={submit} className="grid gap-5 rounded-3xl bg-white p-6 shadow-[0_18px_40px_rgb(11_27_77/0.16)] sm:p-8">
        <Field label="Order ID" error={errors.ref}><input className="field num uppercase" placeholder="AA-" autoComplete="off" autoCapitalize="characters" value={ref} onChange={(e) => setRef(e.target.value)} /></Field>
        <Field label="Mobile number" hint="The number you gave when you ordered." error={errors.phone}><input className="field num" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
        {fail && <Notice tone="error">{fail}</Notice>}
        <Button type="submit" busy={busy}>Open my order</Button>
        <p className="text-[0.95rem] text-soft">Lost your order ID? <a className="link" href={chatLink(site, 'Hi AssignArt, I lost my order ID.')} target="_blank" rel="noreferrer">Message us</a></p>
      </form>
    </div></div>
  );
}

/** A handful of paper squares, thrown once. */
function confetti() {
  if (reducedMotion()) return;
  const box = document.createElement('div');
  box.setAttribute('aria-hidden', 'true'); box.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:70;overflow:hidden';
  document.body.append(box);
  const colors = ['#1f5eff', '#ffb21a', '#ff6f97', '#2ccf97', '#ffffff'];
  for (let i = 0; i < 70; i++) { const s = document.createElement('i'), w = gsap.utils.random(8, 16); s.style.cssText = `position:absolute;left:50%;top:42%;width:${w}px;height:${w * 1.35}px;border-radius:2px;background:${colors[i % 5]}`; box.append(s); }
  gsap.timeline({ onComplete: () => box.remove() })
    .to(box.children, { x: () => gsap.utils.random(-0.5, 0.5) * innerWidth, y: () => gsap.utils.random(-0.45, -0.05) * innerHeight, rotation: () => gsap.utils.random(-300, 300), rotationX: () => gsap.utils.random(0, 360), duration: 0.9, ease: 'power3.out' })
    .to(box.children, { y: () => innerHeight, x: '+=random(-80,80)', rotation: '+=random(-360,360)', rotationX: '+=random(180,720)', duration: () => gsap.utils.random(1.4, 2.6), ease: 'power1.in' }, '-=0.15');
}

export function ConfirmedPage() {
  const { ref = '' } = useParams(), navigate = useNavigate(), [access] = useState(getAccess), [copied, setCopied] = useState(false);
  const mine = access?.ref === ref.toUpperCase() ? access : null;
  const lost = useCallback(() => { setAccess(null); navigate(`/track?ref=${ref}`, { replace: true }); }, [navigate, ref]);
  useEffect(() => { if (!mine) lost(); else { const k = `assignart-thrown-${ref}`; if (!sessionStorage.getItem(k)) { sessionStorage.setItem(k, '1'); confetti(); } } }, [mine, lost, ref]);
  if (!mine) return null;
  return (
    <OrderView access={mine} onLost={lost}>{(o) => (
      <div className="pop mb-9 flex flex-col gap-5 rounded-3xl bg-ink p-6 text-white sm:p-8 md:flex-row md:items-center md:justify-between">
        <div><h2 className="text-3xl sm:text-4xl">{o.pricingMode === 'quotation' ? 'Your brief is with us' : 'Your order is in'}</h2><p className="mt-2 max-w-[48ch] text-pale">Save this order ID. You need it with your mobile number to open this page again at <Link to="/track" className="underline underline-offset-4">Track order</Link>.</p></div>
        <div className="on-dark shrink-0"><p className="display num select-all text-3xl text-marigold sm:text-4xl">{o.ref}</p><button type="button" className="mt-1 font-semibold underline underline-offset-4" onClick={() => navigator.clipboard?.writeText(o.ref).then(() => setCopied(true), () => {})}>{copied ? 'Copied' : 'Copy order ID'}</button></div>
      </div>)}</OrderView>
  );
}
