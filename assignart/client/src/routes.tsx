import type { ComponentType } from 'react';
import { useRouteError, type RouteObject } from 'react-router';
import Layout from './components/Layout.tsx';
import { Loading } from './components/ui.tsx';
import Home from './pages/Home.tsx';

const from = <M,>(load: () => Promise<M>, name: keyof M) => async () => ({ Component: (await load())[name] as ComponentType });
const info = () => import('./pages/Info.tsx'), legal = () => import('./pages/Legal.tsx'), guides = () => import('./pages/Guides.tsx'), track = () => import('./order/TrackPages.tsx');

function Crash() {
  console.error(useRouteError());
  return <div className="wrap max-w-2xl py-40"><h1 className="h-section">This page did not load</h1><p className="lead mt-4 text-soft">It may be a weak connection, or AssignArt was just updated. Reload to try again.</p><button className="btn mt-7" onClick={() => location.reload()}>Reload page</button></div>;
}

export const routes: RouteObject[] = [
  { path: '/admin/*', lazy: from(() => import('./admin/Admin.tsx'), 'default'), HydrateFallback: Loading, ErrorBoundary: Crash },
  {
    element: <Layout />, ErrorBoundary: Crash, HydrateFallback: () => <div className="min-h-svh pt-36"><Loading /></div>,
    children: [{
      ErrorBoundary: Crash, children: [
        { path: '/', element: <Home /> },
        { path: '/about', lazy: from(info, 'About') }, { path: '/services', lazy: from(info, 'Services') }, { path: '/services/:slug', lazy: from(() => import('./pages/Service.tsx'), 'default') }, { path: '/guides', lazy: from(guides, 'Guides') }, { path: '/guides/:slug', lazy: from(guides, 'default') }, { path: '/pricing', lazy: from(info, 'Pricing') }, { path: '/how-it-works', lazy: from(info, 'HowItWorks') },
        { path: '/school', lazy: from(info, 'School') }, { path: '/college', lazy: from(info, 'College') }, { path: '/faqs', lazy: from(info, 'FaqPage') }, { path: '/contact', lazy: from(info, 'Contact') },
        { path: '/privacy', lazy: from(legal, 'Privacy') }, { path: '/terms', lazy: from(legal, 'Terms') }, { path: '/refunds', lazy: from(legal, 'Refunds') },
        { path: '/order', lazy: from(() => import('./order/OrderPage.tsx'), 'default') }, { path: '/order/confirmed/:ref', lazy: from(track, 'ConfirmedPage') }, { path: '/track', lazy: from(track, 'TrackPage') },
        { path: '*', lazy: from(info, 'NotFound') },
      ],
    }],
  },
];
