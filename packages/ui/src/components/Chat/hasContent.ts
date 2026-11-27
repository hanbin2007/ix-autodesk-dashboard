import { Children } from 'react';
import type { ReactNode } from 'react';

/** Whether a slot prop renders anything (iX shows a slot's area only when content is assigned). */
export function hasContent(node: ReactNode): boolean {
  return Children.toArray(node).some((child) => child !== '');
}
