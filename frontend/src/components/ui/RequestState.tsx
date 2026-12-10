import { Alert, Button, Group, Loader, Text } from "@mantine/core";
import { commonStrings } from "../../shared/strings/common";

type StateProps = { message: string };

export function LoadingState({ message }: StateProps) {
  return (
    <Group role="status" py="md" gap="sm" justify="center">
      <Loader size="sm" aria-hidden="true" />
      <Text c="dimmed">{message}</Text>
    </Group>
  );
}

export function ErrorState({ message, onRetry }: StateProps & { onRetry?: () => void }) {
  return (
    <Alert color="red" role="alert">
      <Text>{message}</Text>
      {onRetry && (
        <Button color="red" variant="light" mt="sm" onClick={onRetry}>
          {commonStrings.retry}
        </Button>
      )}
    </Alert>
  );
}

export function EmptyState({ message }: StateProps) {
  return (
    <Text role="status" py="md" c="dimmed" ta="center">
      {message}
    </Text>
  );
}
