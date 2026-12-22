import { Plus } from '@phosphor-icons/react';
import { useSite } from '../lib/site.ts';
import { Loading } from './ui.tsx';

export default function Faqs({ limit }: { limit?: number }) {
  const { data: site } = useSite();
  if (!site) return <Loading />;
  return (
    <div className="border-t-2 border-ink">
      {site.content.faqs.slice(0, limit).map((f) => (
        <details key={f.q} name="faq" className="group border-b-2 border-ink">
          <summary className="flex items-center justify-between gap-6 py-5"><h3 className="text-xl sm:text-2xl">{f.q}</h3><Plus size={26} weight="bold" className="shrink-0 transition-transform duration-300 group-open:rotate-45" /></summary>
          <p className="max-w-[60ch] pb-6 text-soft">{f.a}</p>
        </details>
      ))}
    </div>
  );
}
