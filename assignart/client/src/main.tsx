import './styles.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { createBrowserRouter, matchRoutes } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { ApiError } from './lib/api.ts';
import { handOver, watchEarly } from './lib/early.ts';
import { routes } from './routes.tsx';

const client = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, retry: (n, e) => n < 2 && !(e instanceof ApiError && e.status >= 400 && e.status < 500) } } });
const root = document.getElementById('root')!, ready = root.childElementCount > 0;
if (ready) watchEarly(root);
// The server already drew this page. Load its code first, so React takes over without a blank moment.
if (ready) await Promise.all((matchRoutes(routes, location) ?? []).map(async ({ route }) => { if (typeof route.lazy === 'function') { Object.assign(route, await route.lazy(), { lazy: undefined }); } })).catch(() => {});
const Awake = ({ children }: { children: ReactNode }) => { useEffect(() => { void handOver(root); }, []); return children; };
const app = <QueryClientProvider client={client}><RouterProvider router={createBrowserRouter(routes)} /></QueryClientProvider>;
if (ready) hydrateRoot(root, <Awake>{app}</Awake>); else createRoot(root).render(app);
