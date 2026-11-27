import { Button, Card, EmptyState } from '@ixa/ui';

export function NotFoundPage() {
  return (
    <Card>
      <EmptyState
        icon="question"
        title="Page not found"
        description="The address may be mistyped, or the page has moved."
        action={<Button href="/">Go to overview</Button>}
      />
    </Card>
  );
}
