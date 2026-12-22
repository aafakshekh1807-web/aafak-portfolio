/** A stand-in for the server, only for the preview page. It lives in the browser tab and nothing leaves it. */
import { calculatePrice, checkServiceArea, contactMessageSchema, createOrderSchema, type OrderStatus } from '@assignart/shared';
import raw from './data.json?raw';

const DAY = 86_400_000;
const shift = Math.floor((Date.now() - Date.parse(JSON.parse(raw).capturedAt)) / DAY) * DAY;
/** Move every saved date forward, so the samples always look recent. */
const revive = (_: string, v: unknown) => typeof v !== 'string' ? v : /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(v) ? new Date(Date.parse(v) + shift).toISOString() : /^\d{4}-\d\d-\d\d$/.test(v) ? new Date(Date.parse(v) + shift).toISOString().slice(0, 10) : v;
const QR = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#edf4ff"/><rect x="18" y="18" width="164" height="164" rx="14" fill="none" stroke="#7db7ff" stroke-width="4" stroke-dasharray="10 9"/><text x="100" y="94" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="17" fill="#0b1b4d">Your UPI QR code</text><text x="100" y="118" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#46537f">appears here</text></svg>';
const data = JSON.parse(raw.replaceAll('sample@upi', 'yourname@bank'), revive);
const { site, demo, admin } = data as { site: any; demo: { ref: string; phone: string; order: any }[]; admin: Record<string, any> };
site.payments.methods = ['upi', 'cod'];
const upiFor = (o: any) => { const show = o.due.full > 0 && o.paymentState === 'unpaid' && ['upi', 'cod'].includes(o.paymentMethod); o.upi = show ? { full: { upiId: 'yourname@bank', payeeName: 'AssignArt', link: 'upi://preview', qrSvg: QR }, advance: null } : null; o.availableMethods = ['upi', 'cod']; return o; };
demo.forEach((d) => upiFor(d.order));
export const samples = demo;

class Fail extends Error { constructor(public status: number, public code: string, message: string, public details?: object) { super(message); } }
const now = () => new Date().toISOString(), clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const NOT_SAVED = 'This is a preview, so this change is not saved. It works on the real site.';
const detailOf = (ref: string) => Object.entries(admin).find(([k, v]) => k.startsWith('/orders/') && v.order?.ref === ref)?.[1];
const student = (auth: string | null) => { const d = demo.find((x) => x.ref === auth?.replace('Bearer ', '')); if (!d) throw new Fail(401, 'ACCESS_EXPIRED', 'Enter your order ID and mobile number again.'); return d.order; };

function estimate(b: any) {
  const s = site.services.find((x: any) => x.id === b.serviceId), hours = (Date.parse(b.deadline) - Date.now()) / 3_600_000;
  if (hours < site.business.minimumNoticeHours) throw new Fail(400, 'DEADLINE_TOO_SOON', `We need at least ${site.business.minimumNoticeHours} hours. Pick a later deadline.`, { fields: { 'work.deadline': `Pick a time at least ${site.business.minimumNoticeHours} hours from now` } });
  if (b.audience === 'college' || s.schoolMode === 'quotation') return { mode: 'quotation', breakdown: null, isSample: false };
  return { mode: 'per_page', isSample: s.isSample, breakdown: calculatePrice({ ratePaise: s.ratePaise, minPages: s.minPages, charges: s.charges, pages: b.pages, quantity: b.quantity, hoursToDeadline: hours, materialByAssignArt: b.materialBy === 'assignart', selectedChargeIds: b.chargeIds ?? [], deliveryFeePaise: b.deliveryMethod === 'delivery' ? site.business.deliveryFeePaise : 0 }) };
}
/** Refuses an address outside the area, with the same wording as the server. */
const area = (l: any) => {
  const r = checkServiceArea({ ...site.serviceArea, pincodePrefixes: ['342'] }, l);
  if (r.status === 'outside') throw new Fail(422, 'OUTSIDE_AREA', `Delivery is not available at this address yet. We cover ${site.serviceArea.radiusKm} km around ${site.serviceArea.label}.`, { fields: { 'location.pincode': 'We do not deliver here yet' } });
  return r;
};

/** Keeps the dashboard's order row in step with the order. */
function mirror(o: any) {
  const d = detailOf(o.ref); if (!d) return;
  Object.assign(d.order, { status: o.status, paymentState: o.paymentState, totalPaise: o.totalPaise, paidPaise: o.paidPaise, paymentMethod: o.paymentMethod, priceBreakdown: o.priceBreakdown });
  for (const list of ['/orders', '/orders?quote=1']) { const r = admin[list].rows.find((x: any) => x.ref === o.ref); if (r) Object.assign(r, { status: o.status, paymentState: o.paymentState, totalPaise: o.totalPaise }); }
}
function setStatus(o: any, to: OrderStatus, note: string, actor: string) {
  const from = o.status; o.status = to; o.history.push({ to, note, at: now() });
  o.canChangeLocation = !['out_for_delivery', 'delivered', 'cancelled'].includes(to);
  detailOf(o.ref)?.history.push({ id: Math.random(), from, to, note, actor, admin: actor === 'admin' ? 'Preview admin' : null, at: now() });
  mirror(o);
}

function placeOrder(body: any) {
  const p: any = createOrderSchema.parse(body), a = p.academic, w = p.work, est = estimate({ ...w, audience: a.audience, deliveryMethod: p.deliveryMethod });
  const total = est.breakdown?.totalPaise ?? null, L = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', ref = `AA-${Array.from({ length: 10 }, () => L[Math.floor(Math.random() * L.length)]).join('')}`, svc = site.services.find((s: any) => s.id === w.serviceId);
  const place = p.location && { ...p.location, areaStatus: area(p.location).status };
  const shared = { ref, status: 'received', paymentState: 'unpaid', paymentMethod: p.paymentMethod, pricingMode: est.mode, audience: a.audience, serviceName: svc.name, subject: w.subject, workTitle: w.workTitle, workDescription: w.workDescription, workFormat: w.workFormat, classLevel: a.classLevel ?? null, collegeName: a.collegeName ?? null, course: a.course ?? null, semester: a.semester ?? null, pages: w.pages, quantity: w.quantity, materialBy: w.materialBy, deadline: w.deadline, createdAt: now(), contactName: p.contact.name, contactPhone: p.contact.phone, deliveryMethod: p.deliveryMethod, priceBreakdown: est.breakdown, totalPaise: total, paidPaise: 0 };
  const files = p.files.map((f: any) => ({ name: uploads.get(f.id)?.name ?? 'file', size: uploads.get(f.id)?.size ?? 0, purpose: 'reference' }));
  const order = upiFor({ ...shared, location: place, requestedLocation: null, canChangeLocation: true, due: { full: total ?? 0, advance: 0 }, history: [{ to: 'received', note: '', at: now() }], files, quotation: null, payments: [] });
  if (p.paymentMethod === 'cod') order.payments.push({ method: 'cod', status: 'pending_collection', amountPaise: total, reference: null, note: '', at: now() });
  demo.unshift({ ref, phone: p.contact.phone, order });
  const id = crypto.randomUUID(), row = { id, ref, name: shared.contactName, phone: shared.contactPhone, title: shared.workTitle, serviceName: shared.serviceName, audience: a.audience, status: 'received', paymentState: 'unpaid', pricingMode: est.mode, totalPaise: total, deadline: w.deadline, createdAt: now() };
  const wa = (Object.entries(admin).find(([k]) => k.startsWith('/orders/'))![1].whatsapp as any[]).slice(0, 1).map((t) => ({ ...t, text: `Hi ${p.contact.name}, we have received your AssignArt order ${ref} for ${svc.name}: ${w.workTitle}.` }));
  admin[`/orders/${id}`] = { order: { ...shared, id, specialInstructions: w.specialInstructions, additionalRequirements: w.additionalRequirements, contactWhatsapp: p.contact.whatsapp, contactEmail: p.contact.email }, history: [{ id: 1, from: null, to: 'received', note: '', actor: 'student', admin: null, at: now() }], notes: [], quotations: [], sheetSync: null, whatsapp: wa,
    locations: place ? [{ id: crypto.randomUUID(), state: 'active', ...place, lat: place.lat ?? null, lng: place.lng ?? null, distanceKm: area(p.location).distanceKm, createdAt: now() }] : [],
    files: files.map((f: any) => ({ ...f, id: crypto.randomUUID(), inDrive: false })), payments: order.payments.map((x: any) => ({ ...x, id: crypto.randomUUID(), upiReference: null, createdAt: now(), reviewer: null })) };
  for (const k of ['/orders', ...(est.mode === 'quotation' ? ['/orders?quote=1'] : [])]) { admin[k].rows.unshift(row); admin[k].total++; }
  const ov = admin['/overview']; ov.orders.total++; ov.orders.new++; ov.unread++; ov.notifications.unshift({ id: Date.now(), type: 'order', title: `New ${est.mode === 'quotation' ? 'quotation request' : 'order'} ${ref}: ${svc.name}`, orderId: id, readAt: null, createdAt: now() });
  return { ref, accessToken: ref };
}
export const uploads = new Map<string, { name: string; size: number }>();

function adminRoute(method: string, path: string, q: URLSearchParams, b: any): any {
  if (path === '/login' || path === '/logout') { if (path === '/logout') throw new Fail(400, 'PREVIEW', NOT_SAVED); return { ok: true }; }
  const m = path.match(/^\/orders\/([^/]+)(?:\/(\w+))?$/);
  if (m && admin[`/orders/${m[1]}`]) {
    const d = admin[`/orders/${m[1]}`], o = demo.find((x) => x.ref === d.order.ref)!.order;
    if (method === 'GET') return d;
    if (m[2] === 'status') { if (o.totalPaise === null && !['received', 'under_review', 'cancelled'].includes(b.status)) throw new Fail(409, 'NO_PRICE', 'Send a quotation first.'); setStatus(o, b.status, b.note ?? '', 'admin'); return d; }
    if (m[2] === 'notes') { d.notes.unshift({ id: Math.random(), body: b.body, admin: 'Preview admin', at: now() }); return d; }
    if (m[2] === 'quotation') {
      const totalPaise = b.lines.reduce((s: number, l: any) => s + l.amountPaise, 0), quote = { id: crypto.randomUUID(), status: 'sent', lines: b.lines, totalPaise, message: b.message, validUntil: b.validUntil, respondedAt: null };
      d.quotations.unshift(quote); o.quotation = { ...quote, expired: false }; if (o.status !== 'quotation_sent') setStatus(o, 'quotation_sent', '', 'admin'); return d;
    }
    throw new Fail(400, 'PREVIEW', NOT_SAVED);
  }
  if (method === 'GET') {
    if (path === '/orders') {
      const s = (q.get('q') ?? '').toLowerCase(), all = admin[q.get('quote') ? '/orders?quote=1' : '/orders'];
      const rows = all.rows.filter((r: any) => (!s || [r.ref, r.name, r.phone, r.title].some((x) => x.toLowerCase().includes(s))) && (!q.get('status') || r.status === q.get('status')) && (!q.get('payment') || r.paymentState === q.get('payment')) && (!q.get('audience') || r.audience === q.get('audience')));
      return { ...all, rows, total: rows.length };
    }
    if (path === '/students') { const s = (q.get('q') ?? '').toLowerCase(), rows = admin['/students'].rows.filter((r: any) => !s || `${r.name} ${r.phone} ${r.email}`.toLowerCase().includes(s)); return { ...admin['/students'], rows, total: rows.length }; }
    if (path === '/payments') return admin[q.get('status') ? `/payments?status=${q.get('status')}` : '/payments'] ?? { ...admin['/payments'], rows: [], total: 0 };
    const hit = admin[path + (q.size ? `?${q}` : '')] ?? admin[path];
    if (hit) return hit;
  }
  if (path === '/notifications/read') { admin['/overview'].unread = 0; admin['/overview'].notifications.forEach((n: any) => { n.readAt = now(); }); return { ok: true }; }
  const h = path.match(/^\/messages\/([^/]+)\/handled$/);
  if (h) { const x = admin['/messages'].rows.find((r: any) => String(r.id) === h[1]); x.handledAt = now(); admin['/overview'].openMessages = 0; return { ok: true }; }
  throw new Fail(400, 'PREVIEW', NOT_SAVED);
}

function route(method: string, url: URL, b: any, auth: string | null): any {
  const path = url.pathname.replace(/^\/api/, '');
  if (path.startsWith('/admin')) return adminRoute(method, path.slice(6), url.searchParams, b);
  if (path === '/site') return site;
  if (path === '/pricing/estimate') return estimate(b);
  if (path === '/location/check') return area(b);
  if (path.startsWith('/location/')) return { result: null, suggestions: [] };
  if (path === '/orders') return placeOrder(b);
  if (path === '/contact') { contactMessageSchema.parse(b); return { ok: true }; }
  if (path.startsWith('/uploads/')) return null;
  if (path === '/track') { const d = demo.find((x) => x.ref === String(b.ref).trim().toUpperCase() && x.phone === String(b.phone).replace(/\D/g, '').slice(-10)); if (!d) throw new Fail(404, 'NO_MATCH', 'No order matches that ID and mobile number. Check both and try again.'); return { ref: d.ref, accessToken: d.ref }; }
  const o = student(auth);
  if (path === '/my-order/quotation') {
    const quote = o.quotation; quote.status = b.accept ? 'accepted' : 'rejected';
    const dq = detailOf(o.ref)?.quotations[0]; if (dq) Object.assign(dq, { status: quote.status, respondedAt: now() });
    if (b.accept) { o.totalPaise = quote.totalPaise; o.due = { full: quote.totalPaise, advance: 0 }; o.priceBreakdown = { ratePaise: 0, billablePagesPerCopy: o.pages, billablePages: o.pages, totalPaise: quote.totalPaise, lines: quote.lines.map((l: any) => ({ kind: 'additional', ...l })) }; }
    setStatus(o, b.accept ? 'payment_pending' : 'under_review', b.accept ? 'Quotation accepted' : 'Quotation declined', 'student');
  }
  if (path === '/my-order/payment-method') { o.paymentMethod = b.method; if (b.method === 'cod') { o.payments = o.payments.filter((p: any) => p.status !== 'pending_collection'); o.payments.push({ method: 'cod', status: 'pending_collection', amountPaise: o.due.full, reference: null, note: '', at: now() }); if (o.status === 'payment_pending') setStatus(o, 'confirmed', '', 'student'); } mirror(o); }
  if (path === '/my-order/upi') { o.paymentState = 'pending_verification'; o.payments.push({ method: 'upi', status: 'pending_verification', amountPaise: o.due.full, reference: b.reference, note: '', at: now() }); mirror(o); detailOf(o.ref)?.payments.push({ id: crypto.randomUUID(), method: 'upi', status: 'pending_verification', amountPaise: o.due.full, upiReference: b.reference, note: '', createdAt: now(), reviewer: null }); }
  if (path === '/my-order/location') { const c = area(b); o.requestedLocation = { ...b, areaStatus: c.status }; }
  return { order: upiFor(o) };
}

export function installBackend() {
  const real = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, 'https://preview.invalid');
    if (!url.pathname.startsWith('/api/')) return real(input, init);
    await new Promise((r) => setTimeout(r, 160));
    const json = (status: number, body: unknown) => new Response(body === null ? null : JSON.stringify(body), { status: body === null ? 204 : status, headers: { 'Content-Type': 'application/json' } });
    try { return json(200, clone(route((init?.method ?? 'GET').toUpperCase(), url, init?.body ? JSON.parse(String(init.body)) : {}, new Headers(init?.headers).get('Authorization')))); }
    catch (e) { if (e instanceof Fail) return json(e.status, { error: { code: e.code, message: e.message, details: e.details } }); console.error(e); return json(400, { error: { code: 'PREVIEW', message: NOT_SAVED } }); }
  };
  /** Uploads: same file rules as the server's first check, but the file stays on this device. */
  class FakeXhr {
    status = 0; response: any = null; responseType = ''; upload: any = {}; onload?: () => void; onerror?: () => void; onabort?: () => void; private t?: number;
    open() {} abort() { clearInterval(this.t); this.onabort?.(); }
    send(form: FormData) {
      const f = form.get('file') as File; let p = 0;
      this.t = window.setInterval(() => {
        p += 0.25; this.upload.onprogress?.({ lengthComputable: true, loaded: p, total: 1 });
        if (p < 1) return;
        clearInterval(this.t);
        if (!/\.(pdf|jpe?g|png|docx?)$/i.test(f.name)) { this.status = 415; this.response = { error: { code: 'FILE_REJECTED', message: 'Use a PDF, JPG, PNG, DOC or DOCX file.' } }; } else { const id = crypto.randomUUID(); uploads.set(id, { name: f.name, size: f.size }); this.status = 201; this.response = { id, token: 'preview-upload-token-0000000000000000', name: f.name, size: f.size }; }
        this.onload?.();
      }, 130);
    }
  }
  (window as any).XMLHttpRequest = FakeXhr;
}
