import { Spinner } from '@ixa/ui';

/** Shown while the first page's code loads. */
export function PageLoading() {
  return (
    <div style={{ display: 'grid', placeItems: 'center', minHeight: '60vh', color: 'var(--si-sys-color-text-secondary)' }}>
      <Spinner size="lg" label="Loading page" />
    </div>
  );
}
