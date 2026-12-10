import { Alert, Button, Center, Loader, Paper, Stack, Text } from "@mantine/core";
import { commonStrings } from "../../shared/strings/common";

export function LoadingState() {
  return (
    <Center py="xl" role="status" aria-live="polite">
      <Stack align="center" gap="sm">
        <Loader />
        <Text c="dimmed">{commonStrings.loading}</Text>
      </Stack>
    </Center>
  );
}

export function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <Alert color="red" title={commonStrings.loadError} role="alert">
      <Stack align="flex-start" gap="sm">
        <Text>{commonStrings.loadErrorDescription}</Text>
        <Button color="red" variant="light" onClick={onRetry}>
          {commonStrings.retry}
        </Button>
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
