import type { ReactNode } from 'react';

const TONES = { sky: 'bg-sky', marigold: 'bg-marigold', pink: 'bg-pink', green: 'bg-green', wash: 'bg-wash', blue: 'bg-blue text-white on-dark' } as const;
/** Opening band for inner pages: big statement on the left, a still from the 3D set on the right. */
export default function PageHead({ tone, title, lead, image, children }: { tone: keyof typeof TONES; title: ReactNode; lead?: ReactNode; image?: string; children?: ReactNode }) {
  return (
    <section className={`overflow-hidden ${TONES[tone]}`}>
      <div className={`wrap grid items-center gap-6 pb-14 pt-32 sm:pb-20 sm:pt-40 ${image ? 'lg:grid-cols-[1.35fr_1fr]' : ''}`}>
        <div><h1 className="h-page">{title}</h1>{lead && <p className="lead mt-5 max-w-[46ch]">{lead}</p>}{children && <div className="mt-8 flex flex-wrap gap-3.5">{children}</div>}</div>
        {image && <img src={`/img/${image}.webp`} alt="" width={900} height={760} fetchPriority="high" className="mx-auto -my-10 w-full max-w-80 sm:max-w-sm lg:-my-16 lg:max-w-none lg:scale-125" />}
      </div>
    </section>
  );
}
