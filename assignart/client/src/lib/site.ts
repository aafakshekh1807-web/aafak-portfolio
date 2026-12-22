import { useQuery } from '@tanstack/react-query';
import { whatsappLink, BUSINESS } from '@assignart/shared';
import type { SitePayload } from '../../../server/src/routes/public.ts';
import { api } from './api.ts';

export type Site = SitePayload;
export type SiteService = Site['services'][number];

/** In production the server puts this in the page, so there is no request and no layout jump. */
const inlined = (() => { if (typeof document === 'undefined') return undefined; try { const t = document.getElementById('site-data')?.textContent; return t ? (JSON.parse(t) as Site) : undefined; } catch { return undefined; } })();
const loadedAt = Date.now();

export function useSite() {
  return useQuery({ queryKey: ['site'], queryFn: () => api<Site>('/site'), initialData: inlined, initialDataUpdatedAt: loadedAt, staleTime: 60_000 });
}
export const chatLink = (site: Site | undefined, text = 'Hi AssignArt, I have a question.') => whatsappLink(site?.business.whatsapp ?? BUSINESS.whatsapp, text);
