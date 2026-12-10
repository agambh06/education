import { Alert, Button, Center, Loader, Paper, Stack, Text } from "@mantine/core";
import { commonStrings } from "../../shared/strings/common";

export function LoadingState({ message = commonStrings.loading }: { message?: string }) {
  return (
    <Center py="xl" role="status" aria-live="polite">
      <Stack align="center" gap="sm">
        <Loader />
        <Text c="dimmed">{message}</Text>
      </Stack>
    </Center>
  );
}

export function ErrorState({
  title = commonStrings.loadError,
  message = commonStrings.loadErrorDescription,
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <Alert color="red" title={title} role="alert">
      <Stack align="flex-start" gap="sm">
        <Text>{message}</Text>
        {onRetry ? (
          <Button color="red" variant="light" onClick={onRetry}>
            {commonStrings.retry}
          </Button>
        ) : null}
      </Stack>
    </Alert>
  );
}

export function EmptyState({ children }: { children: string }) {
  return (
    <Paper withBorder p="xl" ta="center" role="status">
      <Text c="dimmed">{children}</Text>
    </Paper>
  );
}
