import { config, integrations } from '../config.ts';
import { AppError } from '../lib/errors.ts';
import { hmacHex, safeEqual } from '../lib/crypto.ts';

async function call(method: 'GET' | 'POST', path: string, body?: unknown): Promise<any> {
  if (!integrations.razorpay()) throw new AppError(503, 'RAZORPAY_NOT_CONFIGURED', 'Online payment is not switched on yet. Please choose another method.');
  const { keyId, keySecret, apiBase } = config.razorpay;
  let res: Response;
  try {
    res = await fetch(apiBase + path, {
      method, signal: AbortSignal.timeout(10_000),
      headers: { Authorization: 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64'), 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch { throw new AppError(502, 'RAZORPAY_FAILED', 'The payment service did not respond. Please try again.'); }
  if (!res.ok) {
    console.error('[razorpay]', method, path, res.status, (await res.text()).slice(0, 300));
    throw new AppError(502, 'RAZORPAY_FAILED', 'The payment service refused the request. Please try again.');
  }
  return res.json();
}

export interface RazorpayPayment { id: string; order_id: string; status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed'; amount: number; currency: string }

export const createRazorpayOrder = (amountPaise: number, receipt: string): Promise<{ id: string; amount: number; currency: string }> =>
  call('POST', '/orders', { amount: amountPaise, currency: 'INR', receipt, notes: { assignart_ref: receipt } });
export const fetchRazorpayPayment = (id: string): Promise<RazorpayPayment> => call('GET', `/payments/${encodeURIComponent(id)}`);
export const captureRazorpayPayment = (id: string, amountPaise: number): Promise<RazorpayPayment> =>
  call('POST', `/payments/${encodeURIComponent(id)}/capture`, { amount: amountPaise, currency: 'INR' });

export const checkoutSignatureValid = (orderId: string, paymentId: string, signature: string) =>
  integrations.razorpay() && safeEqual(hmacHex(config.razorpay.keySecret, `${orderId}|${paymentId}`), signature);
/** Must be given the raw request bytes: re-serialised JSON would not match. */
export const webhookSignatureValid = (raw: Buffer, signature: string) =>
  integrations.razorpayWebhook() && safeEqual(hmacHex(config.razorpay.webhookSecret, raw), signature);
