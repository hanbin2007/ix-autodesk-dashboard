import { Link } from 'react-router';
import type { LinkProps } from '@ixa/ui';

/** Lets framework links (side navigation, breadcrumbs, buttons with href) use the router. */
export function RouterLink({ href, ...rest }: LinkProps) {
  return <Link to={href} {...rest} />;
}
