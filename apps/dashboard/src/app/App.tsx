import { RouterProvider } from 'react-router';
import { UIProvider } from '@ixa/ui';
import { RouterLink } from './RouterLink';
import { router } from './router';

export function App() {
  return (
    <UIProvider defaultTheme="dark" linkComponent={RouterLink}>
      <RouterProvider router={router} />
    </UIProvider>
  );
}
