import { ORDER_STATUS_LABEL, PAYMENT_STATE_LABEL, type OrderStatus, type PaymentState } from '@assignart/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import type { z } from 'zod';
import { Button, Loading, LoadError, Notice } from '../components/ui.tsx';
import { api, ApiError } from '../lib/api.ts';

/** Every admin request goes through here, so an expired session always lands on the sign-in form. */
export const useGet = <T = any,>(path: string, opts: { every?: number } = {}) => useQuery<T>({ queryKey: ['admin', path], queryFn: ({ signal }) => api<T>(`/admin${path}`, { signal }), refetchInterval: opts.every });
export function useSend<T = any>(done?: (r: T) => void) {
  const cache = useQueryClient();
  return useMutation<T, ApiError, { path: string; body?: unknown; method?: string }>({
    mutationFn: ({ path, body, method }) => api<T>(`/admin${path}`, { method: method ?? 'POST', body: body ?? {} }),
    onSuccess: (r) => { void cache.invalidateQueries({ queryKey: ['admin'] }); done?.(r); },
    onError: (e) => { if (e.status === 401) void cache.invalidateQueries({ queryKey: ['admin', '/me'] }); },
  });
}

export function Page({ title, lead, actions, children }: { title: ReactNode; lead?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  useEffect(() => { document.title = `${typeof title === 'string' ? title : 'Admin'} | AssignArt admin`; }, [title]);
  return <div className="pop"><header className="mb-6 flex flex-wrap items-end justify-between gap-4"><div className="min-w-0"><h1 className="text-3xl sm:text-4xl">{title}</h1>{lead && <p className="mt-2 max-w-[70ch] text-soft">{lead}</p>}</div>{actions && <div className="flex flex-wrap gap-2.5">{actions}</div>}</header>{children}</div>;
}
export const Panel = ({ title, actions, children, className = '' }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={`tile min-w-0 p-5 ${className}`}>{(title || actions) && <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl">{title}</h2>{actions}</div>}{children}</section>
);
export const Empty = ({ children }: { children: ReactNode }) => <p className="py-8 text-center text-soft">{children}</p>;
export function Load<T>({ q, children }: { q: { data?: T; error: unknown; refetch: () => void }; children: (d: T) => ReactNode }) {
  if (q.error && !q.data) return <LoadError error={q.error} retry={q.refetch} />;
  return q.data ? <>{children(q.data)}</> : <Loading />;
}
/** Wide tables scroll inside their own box; the page never does. */
export const Table = ({ head, children, label }: { head: ReactNode[]; children: ReactNode; label: string }) => (
  <div className="tile relative overflow-x-auto" tabIndex={0} role="region" aria-label={label}><table className="table"><thead><tr>{head.map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>
);

const TONE: Record<OrderStatus, string> = { received: 'bg-blue', under_review: 'bg-marigold', quotation_sent: 'bg-marigold', payment_pending: 'bg-marigold', confirmed: 'bg-indigo', in_progress: 'bg-indigo', quality_check: 'bg-indigo', ready: 'bg-green', out_for_delivery: 'bg-green', delivered: 'bg-green-dark', cancelled: 'bg-red' };
const Badge = ({ dot, children }: { dot: string; children: ReactNode }) => <span className="inline-flex items-center gap-2 whitespace-nowrap font-semibold"><span aria-hidden className={`size-2.5 rounded-full ${dot}`} />{children}</span>;
export const StatusBadge = ({ s }: { s: OrderStatus }) => <Badge dot={TONE[s]}>{ORDER_STATUS_LABEL[s]}</Badge>;
export const PayBadge = ({ s }: { s: PaymentState }) => <Badge dot={{ unpaid: 'bg-line', pending_verification: 'bg-marigold', partially_paid: 'bg-sky', paid: 'bg-green-dark' }[s]}>{PAYMENT_STATE_LABEL[s]}</Badge>;
export const RECORD_LABEL: Record<string, string> = { created: 'Started', pending_verification: 'To verify', pending_collection: 'To collect', paid: 'Received', failed: 'Failed', rejected: 'Rejected' };

/** Filters live in the URL, so a filtered list can be bookmarked and survives Back. */
export function useFilters() {
  const [params, setParams] = useSearchParams();
  const set = (k: string, v: string) => setParams((p) => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); if (k !== 'page') n.delete('page'); return n; }, { replace: k === 'q' });
  return { params, get: (k: string) => params.get(k) ?? '', set };
}
export function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const [text, setText] = useState(value);
  useEffect(() => { if (text === value) return; const t = setTimeout(() => onChange(text.trim()), 300); return () => clearTimeout(t); }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  return <input type="search" className="field sm:!w-72" aria-label={label} placeholder={label} value={text} onChange={(e) => setText(e.target.value)} />;
}
export const Select = ({ label, options, value, onChange }: { label: string; options: readonly (readonly [string, string])[]; value: string; onChange: (v: string) => void }) => <select className="field !w-auto" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
export function Pager({ total, page, size, onPage }: { total: number; page: number; size: number; onPage: (p: number) => void }) {
  const pages = Math.ceil(total / size);
  return <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="num text-soft">{total} in total{pages > 1 && `, page ${page} of ${pages}`}</p>{pages > 1 && <div className="flex gap-2"><Button small tone="white" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button><Button small tone="white" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</Button></div>}</div>;
}

/** Shown in rupees, stored in paise. */
export function Rupees({ value, onChange, ...rest }: Omit<ComponentProps<'input'>, 'value' | 'onChange'> & { value: number | null; onChange: (paise: number | null) => void }) {
  const [text, setText] = useState(value === null ? '' : String(value / 100));
  useEffect(() => { if (Math.round(Number(text) * 100) !== value) setText(value === null ? '' : String(value / 100)); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="relative"><span aria-hidden className="absolute left-4 top-1/2 -translate-y-1/2 text-soft">₹</span><input {...rest} className="field num !pl-8" inputMode="decimal" value={text} onChange={(e) => { const t = e.target.value; if (!/^-?\d*\.?\d{0,2}$/.test(t)) return; setText(t); onChange(t === '' || t === '-' ? null : Math.round(Number(t) * 100)); }} /></div>;
}
export const Toggle = ({ label, hint, checked, onChange, disabled }: { label: ReactNode; hint?: ReactNode; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) => (
  <label className={`relative flex items-start justify-between gap-5 py-2 ${disabled ? 'opacity-60' : ''}`}><span><span className="font-semibold">{label}</span>{hint && <span className="block text-[0.95rem] text-soft">{hint}</span>}</span>
    <input type="checkbox" role="switch" className="peer absolute inset-0 size-full cursor-pointer opacity-0" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} /><span aria-hidden className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-lg transition-colors peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue ${checked ? 'bg-blue' : 'bg-[#8795bd]'}`}><span className={`absolute left-1 top-1 size-5 rounded-md bg-white transition-transform ${checked ? 'translate-x-5' : ''}`} /></span></label>
);

export const zodErrors = (schema: z.ZodType, v: unknown): Record<string, string> => { const r = schema.safeParse(v); const out: Record<string, string> = {}; if (!r.success) for (const i of r.error.issues) out[i.path.join('.')] ??= i.message; return out; };

/** Loads one settings document, edits a copy, saves it whole. */
export function useSettings<T>(key: string, schema: z.ZodType) {
  const q = useGet<{ value: T }>(`/settings/${key}`), [draft, setDraft] = useState<T | null>(null), [errors, setErrors] = useState<Record<string, string>>({}), [saved, setSaved] = useState(false);
  const cache = useQueryClient(), send = useSend(() => { setDraft(null); setSaved(true); void cache.invalidateQueries({ queryKey: ['site'] }); });
  const v = draft ?? q.data?.value ?? null;
  const set = (p: Partial<T> | T) => { setSaved(false); setDraft(Array.isArray(p) ? (p as T) : { ...(v as T), ...p }); };
  const save = () => { const e = zodErrors(schema, v); setErrors(e); if (Object.keys(e).length === 0) send.mutate({ path: `/settings/${key}`, body: v, method: 'PUT' }, { onError: (x) => setErrors(x.fields) }); };
  const bar = <div className="mt-6 flex flex-wrap items-center gap-4"><Button busy={send.isPending} disabled={!draft} onClick={save}>Save changes</Button><span role="status" className="font-semibold text-green-dark">{saved && !draft && 'Saved'}</span>{Object.keys(errors).length > 0 && <span role="alert" className="font-semibold text-red">Check the marked fields.</span>}{send.error && Object.keys(errors).length === 0 && <Notice tone="error">{send.error.message}</Notice>}</div>;
  return { q, v, set, errors, bar };
}
