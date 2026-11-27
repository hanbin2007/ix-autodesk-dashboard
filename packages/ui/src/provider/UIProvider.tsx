import type { ReactNode } from 'react';
import { ToastProvider } from '../components/Toast/Toast';
import type { ToastProviderProps } from '../components/Toast/Toast';
import { LinkContext } from './LinkContext';
import type { LinkComponent } from './LinkContext';
import { ThemeProvider } from './ThemeProvider';
import type { ThemeProviderProps } from './ThemeProvider';

export interface UIProviderProps extends Omit<ThemeProviderProps, 'children'> {
  children: ReactNode;
  /** The app router's link, so framework links navigate client-side. */
  linkComponent?: LinkComponent;
  toastPosition?: ToastProviderProps['position'];
}

/** Everything the framework needs at the root: theme and density, toasts, and the link component. */
export function UIProvider({ children, linkComponent, toastPosition, ...theme }: UIProviderProps) {
  const content = (
    <ThemeProvider {...theme}>
      <ToastProvider position={toastPosition}>{children}</ToastProvider>
    </ThemeProvider>
  );
  return linkComponent ? <LinkContext.Provider value={linkComponent}>{content}</LinkContext.Provider> : content;
}
