import { FileArrowUp, FileDoc, FileImage, FilePdf, Trash, X } from '@phosphor-icons/react';
import { UPLOAD_EXTENSIONS, UPLOAD_MAX_BYTES, UPLOAD_MAX_FILES } from '@assignart/shared';
import { useEffect, useRef, useState } from 'react';
import { uploadFile } from '../lib/api.ts';
import { bytes } from '../lib/dates.ts';
import type { UploadedFile } from './draft.ts';

interface Pending { key: string; file: File; progress: number; error?: string; abort: () => void }
const Icon = ({ name }: { name: string }) => { const I = /\.pdf$/i.test(name) ? FilePdf : /\.docx?$/i.test(name) ? FileDoc : FileImage; return <I size={34} weight="fill" className="shrink-0 text-blue" />; };

export default function Uploader({ files, onChange, max = UPLOAD_MAX_FILES, onBusy, accept = UPLOAD_EXTENSIONS }: { files: UploadedFile[]; onChange: (update: (f: UploadedFile[]) => UploadedFile[]) => void; max?: number; onBusy?: (busy: boolean) => void; accept?: readonly string[] }) {
  const [pending, setPending] = useState<Pending[]>([]), [over, setOver] = useState(false), [note, setNote] = useState('');
  const input = useRef<HTMLInputElement>(null), live = useRef<Pending[]>([]);
  const kinds = accept.map((x) => x.toUpperCase()).filter((x) => x !== 'JPEG').join(', ');
  live.current = pending;
  const busy = pending.some((p) => !p.error);
  useEffect(() => { onBusy?.(busy); }, [busy, onBusy]);
  useEffect(() => () => { live.current.forEach((p) => p.abort()); onBusy?.(false); }, [onBusy]);
  const patch = (key: string, v: Partial<Pending>) => setPending((l) => l.map((p) => (p.key === key ? { ...p, ...v } : p)));

  const start = (file: File, key: string = crypto.randomUUID()) => {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const error = !accept.includes(ext) ? `Use ${kinds}.` : file.size > UPLOAD_MAX_BYTES ? `This file is ${bytes(file.size)}. The limit is 15 MB.` : file.size === 0 ? 'This file is empty.' : undefined;
    if (error) { setPending((l) => [...l.filter((p) => p.key !== key), { key, file, progress: 0, error, abort: () => {} }]); return; }
    const up = uploadFile(file, (progress) => patch(key, { progress }));
    setPending((l) => [...l.filter((p) => p.key !== key), { key, file, progress: 0, abort: up.abort }]);
    up.promise.then((f) => { setPending((l) => l.filter((p) => p.key !== key)); onChange((all) => [...all, f]); }, (e: Error & { code?: string }) => { if (e.code !== 'ABORTED') patch(key, { error: e.message }); });
  };
  const add = (list: FileList | null) => {
    if (!list?.length) return;
    const room = max - files.length - pending.filter((p) => !p.error).length, picked = [...list];
    setNote(picked.length > room ? `You can attach up to ${max} ${max === 1 ? 'file' : 'files'}. ${room > 0 ? `Only the first ${room} ${room === 1 ? 'was' : 'were'} added.` : 'Remove one to add another.'}` : '');
    picked.slice(0, Math.max(0, room)).forEach((f) => start(f));
    if (input.current) input.current.value = '';
  };
  const drop = (id: string) => {
    const f = files.find((x) => x.id === id);
    onChange((all) => all.filter((x) => x.id !== id));
    if (f) void fetch(`/api/uploads/${id}`, { method: 'DELETE', headers: { 'X-Upload-Token': f.token } }).catch(() => {});
  };
  const full = files.length + pending.filter((p) => !p.error).length >= max;
  return (
    <div>
      {!full && <label onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
        className={`relative flex cursor-pointer flex-col items-center gap-1 rounded-3xl border border-dashed px-6 py-9 text-center transition-[transform,border-color,background-color] duration-200 focus-within:border-blue ${over ? 'scale-[1.01] border-blue bg-blue-wash' : 'border-[#a1a1a6] bg-wash hover:border-blue'}`}>
        <FileArrowUp size={52} weight="fill" className={`text-blue transition-transform duration-300 ease-spring ${over ? '-translate-y-2 scale-110' : ''}`} />
        <span className="mt-1 text-lg font-bold">{over ? 'Drop to upload' : 'Choose files or drop them here'}</span>
        <span className="text-[0.95rem] text-soft">{kinds}, up to 15 MB each</span>
        <input ref={input} type="file" multiple={max > 1} accept={accept.map((x) => `.${x}`).join(',')} onChange={(e) => add(e.target.files)} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>}
      <p role="status" className={note ? 'mt-3 font-semibold text-red' : 'sr-only'}>{note || (busy ? 'Uploading' : files.length ? `${files.length} files attached` : '')}</p>
      {(files.length > 0 || pending.length > 0) && <ul className="mt-4 grid gap-2.5">
        {files.map((f) => <li key={f.id} className="tile pop flex items-center gap-3 px-4 py-3"><Icon name={f.name} /><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{f.name}</span><span className="text-[0.95rem] text-soft">{bytes(f.size)}, uploaded</span></span><button type="button" onClick={() => drop(f.id)} aria-label={`Remove ${f.name}`} className="rounded-xl p-2.5 hover:bg-pink-wash hover:text-red"><Trash size={22} weight="bold" /></button></li>)}
        {pending.map((p) => <li key={p.key} className={`tile flex items-center gap-3 px-4 py-3 ${p.error ? '!border-red' : ''}`}><Icon name={p.file.name} />
          <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{p.file.name}</span>
            {p.error ? <span role="alert" className="text-[0.95rem] font-semibold text-red">{p.error} {p.file.size <= UPLOAD_MAX_BYTES && p.file.size > 0 && accept.includes(p.file.name.split('.').pop()!.toLowerCase()) && <button type="button" className="link" onClick={() => start(p.file, p.key)}>Try again</button>}</span>
              : <span className="mt-1.5 block h-2.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-label={`Uploading ${p.file.name}`} aria-valuenow={Math.round(p.progress * 100)} aria-valuemin={0} aria-valuemax={100}><span className="block h-full origin-left rounded-full bg-blue transition-transform" style={{ transform: `scaleX(${p.progress})` }} /></span>}</span>
          <button type="button" aria-label={p.error ? `Dismiss ${p.file.name}` : `Cancel upload of ${p.file.name}`} onClick={() => { p.abort(); setPending((l) => l.filter((x) => x.key !== p.key)); }} className="rounded-xl p-2.5 hover:bg-wash"><X size={22} weight="bold" /></button></li>)}
      </ul>}
    </div>
  );
}
