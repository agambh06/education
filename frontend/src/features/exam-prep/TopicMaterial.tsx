import { Button, Group, Paper, Stack, Text, Textarea, Title } from "@mantine/core";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { prepLimits } from "../../../../backend/src/services/practice-questions";
import { ErrorState } from "../../components/ui/RequestState";
import type { PrepService, PrepTopic } from "./service";
import { prepStrings } from "./strings";

const strings = prepStrings.material;

interface Props {
  topic: PrepTopic;
  demo: boolean;
  service: PrepService;
  onSaved: () => Promise<void>;
  disabled: boolean;
  onEdit: (active: boolean) => void;
}

export function TopicMaterial({ topic, demo, service, onSaved, disabled, onEdit }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const save = useMutation({
    mutationFn: (text: string | null) => service.saveSource(topic.id, text),
    retry: false,
    gcTime: 0,
    onSuccess: async () => {
      await onSaved();
      setDraft(null);
      setConfirming(false);
      onEdit(false);
    },
  });
  const error =
    draft === null
      ? undefined
      : !draft.trim()
        ? strings.required
        : draft.length > prepLimits.text
          ? strings.tooLong(prepLimits.text)
          : undefined;

  return (
    <Paper component="section" aria-label={topic.name} withBorder p="md" miw={0}>
      <Stack gap="sm">
        <Title order={3} fz="lg">
          {topic.name}
        </Title>
        {draft !== null ? (
          <Textarea
            label={strings.label(topic.name)}
            value={draft}
            onChange={(event) => setDraft(event.currentTarget.value)}
            disabled={save.isPending}
            rows={5}
            error={error}
            description={strings.length(draft.length, prepLimits.text)}
          />
        ) : topic.text ? (
          <>
            <Text size="sm" mah={150} style={{ overflow: "auto", whiteSpace: "pre-wrap" }}>
              {topic.text}
            </Text>
            <Text size="xs" c="dimmed">
              {strings.length(topic.text.length, prepLimits.text)}
            </Text>
          </>
        ) : (
          <Text size="sm" c="dimmed">
            {strings.empty}
          </Text>
        )}
        {save.isError && <ErrorState message={strings.saveError} />}
        {save.isSuccess && (
          <Text role="status" size="sm" c="teal">
            {save.variables === null ? strings.removed : demo ? strings.savedDemo : strings.saved}
          </Text>
        )}
        <Group gap="xs">
          {draft !== null || confirming ? (
            <>
              <Button
                color={confirming ? "red" : undefined}
                loading={save.isPending}
                disabled={Boolean(error)}
                onClick={() => save.mutate(draft?.trim() ?? null)}
              >
                {confirming ? strings.confirmRemove : strings.save}
              </Button>
              <Button
                variant="default"
                disabled={save.isPending}
                onClick={() => {
                  setDraft(null);
                  setConfirming(false);
                  onEdit(false);
                  save.reset();
                }}
              >
                {prepStrings.cancel}
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="light"
                disabled={disabled}
                onClick={() => {
                  save.reset();
                  onEdit(true);
                  setDraft(topic.text ?? "");
                }}
              >
                {topic.text ? strings.edit : strings.add}
              </Button>
              {topic.text && (
                <Button
                  color="red"
                  variant="subtle"
                  disabled={disabled}
                  onClick={() => {
                    save.reset();
                    onEdit(true);
                    setConfirming(true);
                  }}
                >
                  {strings.remove}
                </Button>
              )}
            </>
          )}
        </Group>
      </Stack>
    </Paper>
  );
}
