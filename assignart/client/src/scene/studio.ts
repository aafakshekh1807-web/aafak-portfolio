/** Development only. Renders the still images in public/img (see scripts/render-stills.mjs). Not part of the build. */
import { mountCity } from './city.ts';
import { mountFilm } from './film.ts';
import { mountGroup } from './group.ts';
import { mountViewer } from './viewer.ts';

const q = new URLSearchParams(location.search), host = document.getElementById('root')!, n = (k: string, d: number) => Number(q.get(k) ?? d), o = q.get('o');
if (o === 'group') await mountGroup(host, q.get('set') ?? 'all');
else if (o === 'city') await mountCity(host, { start: n('p', 0), playing: false, still: true });
else if (o === 'film') await mountFilm(host, { progress: { current: n('p', 0) }, still: true });
else await mountViewer(host, { slug: o ?? 'practical-file', still: { rx: n('rx', 0.08), ry: n('ry', -0.52), rz: n('rz', 0), s: n('s', 1.12), y: n('y', 0.12) } });
document.title = 'ready';
