/** Renders a public page to HTML on the server, so search engines and slow phones get the words without waiting for JavaScript. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToString } from 'react-dom/server';
import { createStaticHandler, createStaticRouter, StaticRouterProvider } from 'react-router';
import type { Site } from './lib/site.ts';
import { routes } from './routes.tsx';

const handler = createStaticHandler(routes);
export async function render(path: string, site: Site): Promise<string> {
  const context = await handler.query(new Request(`http://localhost${path}`));
  if (context instanceof Response) return '';
  const client = new QueryClient({ defaultOptions: { queries: { enabled: false, gcTime: Infinity } } });
  client.setQueryData(['site'], site);
  const html = renderToString(<QueryClientProvider client={client}><StaticRouterProvider router={createStaticRouter(handler.dataRoutes, context)} context={context} hydrate={false} /></QueryClientProvider>);
  client.clear();
  return html;
}
