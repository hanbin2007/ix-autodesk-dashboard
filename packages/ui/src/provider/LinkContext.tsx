import { createContext, useContext } from 'react';
import type { AnchorHTMLAttributes, ComponentType } from 'react';

export type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

/**
 * The component the framework renders for internal links (side navigation, breadcrumbs,
 * buttons with `href`). Defaults to a plain <a>; an app with a client-side router passes its
 * own Link through <UIProvider linkComponent={…}>, so the framework never depends on a router.
 */
export type LinkComponent = ComponentType<LinkProps>;

function DefaultLink(props: LinkProps) {
  return <a {...props} />;
}

export const LinkContext = createContext<LinkComponent>(DefaultLink);

export function UILink(props: LinkProps) {
  const Component = useContext(LinkContext);
  return <Component {...props} />;
}

/** External links (http…, mailto:, tel:) and generated files (data:, blob:) always use a plain <a>. */
export function isExternalHref(href: string): boolean {
  return (
    /^([a-z][a-z\d+\-.]*:)?\/\//i.test(href) || /^(mailto|tel|data|blob):/i.test(href)
  );
}
