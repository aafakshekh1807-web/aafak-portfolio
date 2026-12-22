import { CheckCircle, Copy, CreditCard, HourglassMedium, Money, QrCode } from '@phosphor-icons/react';
import { formatPaise, PAYMENT_METHOD_LABEL, upiSubmitSchema, type PaymentMethod } from '@assignart/shared';
import { useState } from 'react';
import { Button, Choice, Field, Group, Notice } from '../components/ui.tsx';
import { api, ApiError } from '../lib/api.ts';
import { chatLink, useSite } from '../lib/site.ts';
import { bearer, type Access } from './access.ts';
import type { OrderData } from './OrderView.tsx';
import Uploader from './Uploader.tsx';
import type { UploadedFile } from './draft.ts';

let checkout: Promise<void> | null = null;
const loadCheckout = () => checkout ??= new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = 'https://checkout.razorpay.com/v1/checkout.js';
  s.onload = () => ok(); s.onerror = () => { checkout = null; s.remove(); no(new Error('The payment window could not load. Check your connection and try again.')); };
  document.head.append(s);
});

export default function PayPanel({ o, access, update }: { o: OrderData; access: Access; update: (o: OrderData) => void }) {
  const { data: site } = useSite();
  const [choice, setChoice] = useState<'full' | 'advance'>(o.due.advance > 0 ? 'advance' : 'full'), [busy, setBusy] = useState(''), [error, setError] = useState(''), [note, setNote] = useState('');
  const [reference, setReference] = useState(''), [refError, setRefError] = useState(''), [proof, setProof] = useState<UploadedFile[]>([]), [uploading, setUploading] = useState(false), [copied, setCopied] = useState(false);
  const pick = choice === 'advance' && o.due.advance > 0 ? 'advance' : 'full', amount = pick === 'advance' ? o.due.advance : o.due.full;
  const headers = bearer(access);
  const run = async (name: string, f: () => Promise<void>) => { setBusy(name); setError(''); setNote(''); try { await f(); } catch (e) { setError((e as Error).message); } finally { setBusy(''); } };

  if (o.totalPaise === null || o.status === 'cancelled') return null;
  if (o.paymentState === 'paid') return <section className="flex items-center gap-4 rounded-3xl bg-green-wash p-6"><CheckCircle size={48} weight="fill" className="shrink-0 text-green-dark" /><div><h2 className="text-2xl">Paid in full</h2><p className="mt-1">{formatPaise(o.paidPaise)} received. Thank you.</p></div></section>;
  if (o.paymentState === 'pending_verification') {
    const p = [...o.payments].reverse().find((x) => x.status === 'pending_verification');
    return <section className="flex gap-4 rounded-3xl bg-marigold-wash p-6"><HourglassMedium size={48} weight="fill" className="shrink-0 text-marigold-dark" /><div className="min-w-0"><h2 className="text-2xl">Checking your payment</h2><p className="mt-1">We match every UPI reference with our bank by hand. This page changes once it is done.</p>{p && <p className="mt-2 break-words font-semibold">{formatPaise(p.amountPaise)}, reference {p.reference}</p>}</div></section>;
  }

  const switchTo = (method: PaymentMethod) => run('method', async () => update((await api<{ order: OrderData }>('/my-order/payment-method', { headers, body: { method } })).order));
  const payOnline = () => run('razorpay', async () => {
    await loadCheckout();
    const r = await api<{ razorpayOrderId: string; amountPaise: number; keyId: string; prefill: Record<string, string> }>('/my-order/razorpay', { headers, body: { choice: pick } });
    await new Promise<void>((done, fail) => {
      const rz = new (window as any).Razorpay({
        key: r.keyId, order_id: r.razorpayOrderId, amount: r.amountPaise, currency: 'INR', name: 'AssignArt', description: `Order ${o.ref}`, prefill: r.prefill, theme: { color: '#1f5eff' },
        // The page only says "paid" after our server has checked the signature and asked Razorpay.
        handler: (x: unknown) => { setNote('Checking your payment with Razorpay'); api<{ state: string; order: OrderData }>('/my-order/razorpay/verify', { headers, body: x }).then((v) => { update(v.order); setNote(v.state === 'paid' ? '' : 'Razorpay is still processing this payment. This page will update when it is confirmed.'); done(); }, fail); },
        modal: { ondismiss: () => { setNote('Payment window closed. If money left your account, it will show here soon.'); done(); } },
      });
      rz.on('payment.failed', (x: any) => setError(x?.error?.description || 'The payment did not go through. You can try again.'));
      rz.open();
    });
  });
  const sendUpi = () => {
    const parsed = upiSubmitSchema.safeParse({ reference, choice: pick, screenshot: proof[0] ? { id: proof[0].id, token: proof[0].token } : null });
    setRefError(parsed.success ? '' : parsed.error.issues[0]!.message);
    if (parsed.success) void run('upi', async () => { try { update((await api<{ order: OrderData }>('/my-order/upi', { headers, body: parsed.data })).order); } catch (e) { const f = (e as ApiError).fields?.reference; if (f) setRefError(f); throw e; } });
  };
  const upi = pick === 'advance' ? o.upi?.advance : o.upi?.full, cod = o.paymentMethod === 'cod', rejected = o.payments.at(-1)?.status === 'rejected' ? o.payments.at(-1)! : null;
  const nothingDue = o.due.full === 0;
  return (
    <section aria-label="Payment" className="tile p-5 sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-3"><h2 className="text-2xl">{cod && nothingDue ? 'Pay on delivery' : o.paymentMethod ? 'Pay for your order' : 'Choose how to pay'}</h2><p className="display text-4xl">{formatPaise(nothingDue ? o.totalPaise - o.paidPaise : amount)}</p></div>
      {o.paidPaise > 0 && <p className="mt-1 text-soft">{formatPaise(o.paidPaise)} already received of {formatPaise(o.totalPaise)}.</p>}
      {rejected && <Notice tone="error" className="mt-4">We could not match your last payment{rejected.reference && ` (reference ${rejected.reference})`}.{rejected.note && ` ${rejected.note}`} Please check it and send it again.</Notice>}
      <div className="mt-5 grid gap-5">
        {!cod && o.due.advance > 0 && o.due.advance < o.due.full && <Group legend="How much now?"><div className="grid gap-3 sm:grid-cols-2"><Choice name="amount" value="advance" checked={pick === 'advance'} onChange={() => setChoice('advance')} title={`Advance ${formatPaise(o.due.advance)}`} detail="Confirms your order" /><Choice name="amount" value="full" checked={pick === 'full'} onChange={() => setChoice('full')} title={`Full ${formatPaise(o.due.full)}`} detail="Nothing left to pay" /></div></Group>}
        {cod && <Notice>{nothingDue ? 'Keep the amount ready when your file arrives. We mark it as paid after we receive the cash.' : `An advance of ${formatPaise(o.due.full)} confirms a cash on delivery order. You pay the rest at delivery.`}</Notice>}
        {(o.paymentMethod === 'razorpay' || (cod && !nothingDue && o.availableMethods.includes('razorpay'))) && <div><Button busy={busy === 'razorpay'} onClick={payOnline}><CreditCard size={22} weight="fill" />Pay {formatPaise(amount)} online</Button><p className="mt-3 text-[0.95rem] text-soft">Opens Razorpay, where you can use UPI, a card or net banking.</p></div>}
        {upi && <div className="grid gap-6 border-t-2 border-dashed border-line pt-5 md:grid-cols-[13rem_1fr]">
          <div><div role="img" aria-label={`UPI QR code for ${formatPaise(amount)}`} className="rounded-2xl border-2 border-line p-2 [&_svg]:block [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: upi.qrSvg }} /><a href={upi.link} className="btn btn-sm mt-4 w-full md:hidden">Open UPI app</a></div>
          <div className="grid content-start gap-5">
            <div><p className="text-soft">Pay to</p><p className="flex flex-wrap items-center gap-2 text-lg font-bold"><span className="break-all">{upi.upiId}</span><button type="button" className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-base text-blue hover:bg-wash" onClick={() => navigator.clipboard?.writeText(upi.upiId).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }, () => {})}><Copy size={18} weight="bold" />{copied ? 'Copied' : 'Copy'}</button></p>{upi.payeeName && <p className="text-soft">{upi.payeeName}</p>}</div>
            <Field label="UPI reference number" hint="After you pay, copy the UTR or reference number from your payment app." error={refError}><input className="field num" value={reference} onChange={(e) => setReference(e.target.value)} autoComplete="off" /></Field>
            <div><p className="mb-1.5 font-semibold">Payment screenshot <span className="font-normal text-soft">(optional)</span></p><Uploader max={1} files={proof} onChange={setProof} onBusy={setUploading} accept={['jpg', 'jpeg', 'png', 'pdf']} /></div>
            <Button className="justify-self-start" busy={busy === 'upi'} disabled={uploading} onClick={sendUpi}>Send for checking</Button>
          </div></div>}
        {o.availableMethods.length === 0 && <Notice tone="warn">No payment method is available right now. Please <a className="link" href={chatLink(site, `Hi AssignArt, I want to pay for order ${o.ref}.`)} target="_blank" rel="noreferrer">message us</a>.</Notice>}
        {(!o.paymentMethod || o.availableMethods.some((m) => m !== o.paymentMethod)) && <div className="border-t-2 border-dashed border-line pt-5"><p className="mb-3 font-semibold">{o.paymentMethod ? 'Use a different way to pay' : 'Payment method'}</p><div className="flex flex-wrap gap-3">{o.availableMethods.filter((m) => m !== o.paymentMethod).map((m) => { const I = { razorpay: CreditCard, upi: QrCode, cod: Money }[m]; return <Button key={m} tone="white" small disabled={Boolean(busy)} onClick={() => switchTo(m)}><I size={20} weight="fill" className="text-blue" />{PAYMENT_METHOD_LABEL[m]}</Button>; })}</div></div>}
      </div>
      <div role="status">{note && <Notice className="mt-4">{note}</Notice>}</div>
      {error && <Notice tone="error" className="mt-4">{error}</Notice>}
    </section>
  );
}
