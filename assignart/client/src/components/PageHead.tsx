import type { ReactNode } from 'react';

/** Opening of an inner page: a large centred statement, with a photo of the file under it. */
export default function PageHead({ title, lead, image, children }: { title: ReactNode; lead?: ReactNode; image?: string; children?: ReactNode }) {
  return (
    <section className={`overflow-hidden ${image ? 'bg-wash' : ''}`}>
      <div className={`wrap flex flex-col items-center text-center ${image ? 'pt-28 sm:pt-36' : 'pb-6 pt-32 sm:pb-10 sm:pt-44'}`}>
        <h1 className="h-page rise max-w-[17ch]">{title}</h1>
        {lead && <p className="lead rise mt-5 max-w-[44ch] text-soft [animation-delay:70ms]">{lead}</p>}
        {children && <div className="rise mt-8 flex flex-wrap justify-center gap-3 [animation-delay:120ms]">{children}</div>}
        {image && <img src={`/img/${image}.webp`} alt="" width={1800} height={680} fetchPriority="high" className="rise mt-4 w-full max-w-5xl max-sm:w-[165%] max-sm:max-w-none [animation-delay:140ms]" />}
      </div>
    </section>
  );
}
