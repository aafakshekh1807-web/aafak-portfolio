import './styles.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { ApiError } from './lib/api.ts';
import { routes } from './routes.tsx';

const client = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, retry: (n, e) => n < 2 && !(e instanceof ApiError && e.status >= 400 && e.status < 500) } } });
createRoot(document.getElementById('root')!).render(<QueryClientProvider client={client}><RouterProvider router={createBrowserRouter(routes)} /></QueryClientProvider>);
