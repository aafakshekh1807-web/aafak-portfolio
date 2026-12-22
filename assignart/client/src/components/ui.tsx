import { CheckCircle, Info, SpinnerGap, WarningCircle, X } from '@phosphor-icons/react';
import { cloneElement, useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactElement, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import { gsap, reducedMotion } from '../lib/motion.ts';

type Tone = 'blue' | 'ink' | 'white' | 'marigold' | 'red';
const cls = (tone: Tone, small?: boolean, extra = '') => `btn ${tone === 'blue' ? '' : `btn-${tone}`} ${small ? 'btn-sm' : ''} ${extra}`;

export function Button({ tone = 'blue', small, busy, className, children, disabled, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone; small?: boolean; busy?: boolean }) {
  return (
    <button type="button" {...rest} disabled={disabled || busy} aria-busy={busy || undefined} className={cls(tone, small, className)}>
      {busy && <SpinnerGap size={20} weight="bold" className="animate-[spin_0.8s_linear_infinite]" />}{children}
    </button>
  );
}
export function ButtonLink({ tone = 'blue', small, className, magnetic, ...rest }: LinkProps & { tone?: Tone; small?: boolean; magnetic?: boolean }) {
  const wrap = useRef<HTMLSpanElement>(null);
  const link = <Link viewTransition {...rest} className={cls(tone, small, className)} />;
  if (!magnetic) return link;
  // The pull is on a wrapper so it never fights the button's own press animation.
  const move = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || reducedMotion()) return;
    const r = wrap.current!.getBoundingClientRect();
    gsap.to(wrap.current, { x: (e.clientX - r.left - r.width / 2) * 0.22, y: (e.clientY - r.top - r.height / 2) * 0.3, duration: 0.3, ease: 'power3.out' });
  };
  return <span ref={wrap} className="inline-flex" onPointerMove={move} onPointerLeave={() => gsap.to(wrap.current, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, 0.4)' })}>{link}</span>;
}

/** Label, hint and error wired to one control. */
export function Field({ label, hint, error, optional, children, className = '' }: { label: ReactNode; hint?: ReactNode; error?: string; optional?: boolean; children: ReactElement<any>; className?: string }) {
  const id = useId();
  const described = [hint && `${id}h`, error && `${id}e`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-semibold">{label}{optional && <span className="font-normal text-soft"> (optional)</span>}</label>
      {cloneElement(children, { id, 'aria-describedby': described, 'aria-invalid': error ? true : undefined })}
      {hint && <p id={`${id}h`} className="mt-1.5 text-[0.95rem] text-soft">{hint}</p>}
      <FieldError id={`${id}e`}>{error}</FieldError>
    </div>
  );
}
export function FieldError({ children, id }: { children?: string; id?: string }) {
  return children ? <p id={id} data-error className="mt-1.5 flex items-start gap-1.5 text-[0.95rem] font-semibold text-red"><WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0" />{children}</p> : null;
}
export function Group({ legend, hint, error, optional, children }: { legend: ReactNode; hint?: ReactNode; error?: string; optional?: boolean; children: ReactNode }) {
  const id = useId();
  return (
    <fieldset aria-describedby={error ? id : undefined}>
      <legend className="mb-2 font-semibold">{legend}{optional && <span className="font-normal text-soft"> (optional)</span>}</legend>
      {hint && <p className="-mt-1 mb-2.5 text-[0.95rem] text-soft">{hint}</p>}
      {children}<FieldError id={id}>{error}</FieldError>
    </fieldset>
  );
}
export function Choice({ name, value, checked, onChange, title, detail, icon, type = 'radio', className = '' }: { name: string; value: string; checked: boolean; onChange: () => void; title: ReactNode; detail?: ReactNode; icon?: ReactNode; type?: 'radio' | 'checkbox'; className?: string }) {
  return (
    <label className={`choice ${className}`}>
      {/* onClick as well, so picking the already selected card still moves on */}
      <input type={type} name={name} value={value} checked={checked} onChange={onChange} />
      {icon}
      <span className="min-w-0 flex-1"><span className="block font-bold leading-tight">{title}</span>{detail && <span className="mt-0.5 block text-[0.95rem] leading-snug text-soft">{detail}</span>}</span>
      {checked && <CheckCircle size={24} weight="fill" className="pop shrink-0 text-blue" />}
    </label>
  );
}

export function Notice({ tone = 'info', children, className = '' }: { tone?: 'info' | 'error' | 'good' | 'warn'; children: ReactNode; className?: string }) {
  const look = { info: ['bg-pale', <Info key="i" size={22} weight="fill" className="text-blue" />], error: ['bg-pink-wash', <WarningCircle key="i" size={22} weight="fill" className="text-red" />], good: ['bg-green-wash', <CheckCircle key="i" size={22} weight="fill" className="text-green-dark" />], warn: ['bg-marigold-wash', <WarningCircle key="i" size={22} weight="fill" className="text-marigold-dark" />] }[tone] as [string, ReactNode];
  return <div role={tone === 'error' ? 'alert' : undefined} className={`flex gap-3 rounded-2xl px-4 py-3.5 ${look[0]} ${className}`}><span className="mt-0.5 shrink-0">{look[1]}</span><div className="min-w-0 flex-1">{children}</div></div>;
}
export function Loading({ label = 'Loading' }: { label?: string }) {
  return <div role="status" className="flex items-center justify-center gap-3 py-16 text-soft"><SpinnerGap size={26} weight="bold" className="animate-[spin_0.8s_linear_infinite] text-blue" />{label}</div>;
}
export function LoadError({ error, retry }: { error: unknown; retry?: () => void }) {
  return <Notice tone="error"><p>{(error as Error)?.message ?? 'Something went wrong.'}</p>{retry && <button onClick={retry} className="link mt-1">Try again</button>}</Notice>;
}

export function Dialog({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => { const d = ref.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} data-lenis-prevent className={`w-[min(100%-1.5rem,${wide ? '52rem' : '34rem'})] rounded-3xl bg-white p-0 text-ink open:animate-[pop_0.3s_ease-out]`} style={{ width: `min(100% - 1.5rem, ${wide ? '52rem' : '34rem'})` }}>
      {open && <div className="p-5 sm:p-7">
        <div className="mb-5 flex items-start justify-between gap-4"><h2 id={id} className="text-2xl">{title}</h2><button type="button" onClick={onClose} aria-label="Close" className="-m-1.5 rounded-xl p-2 hover:bg-wash"><X size={22} weight="bold" /></button></div>
        {children}
      </div>}
    </dialog>
  );
}
