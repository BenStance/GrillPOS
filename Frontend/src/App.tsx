import { AppRouter } from '@/app/router/AppRouter';

/**
 * Application root.
 *
 * BrowserRouter and the shared providers are mounted by AppProviders in
 * main.tsx. Route definitions, layouts, and access guards live in app/router.
 */
export function App() {
  return <AppRouter />;
}

export default App;
