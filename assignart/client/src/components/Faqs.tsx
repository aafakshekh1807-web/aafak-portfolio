import { Plus } from '@phosphor-icons/react';
import { useSite } from '../lib/site.ts';
import { Loading } from './ui.tsx';

export default function Faqs({ limit }: { limit?: number }) {
  const { data: site } = useSite();
  if (!site) return <Loading />;
  return (
    <div className="border-t border-line">
      {site.content.faqs.slice(0, limit).map((f) => (
        <details key={f.q} name="faq" className="group border-b border-line">
          <summary className="flex items-center justify-between gap-6 py-5"><h3 className="text-lg sm:text-[1.35rem]">{f.q}</h3><Plus size={22} className="shrink-0 transition-transform duration-200 group-open:rotate-45" /></summary>
          <p className="max-w-[60ch] pb-6 text-soft">{f.a}</p>
        </details>
      ))}
    </div>
  );
}
