import { ActionIcon, Button, Group, Paper, SimpleGrid, Stack, Text, TextInput, Title } from "@mantine/core";
import { IconPlus, IconTrash } from "@tabler/icons-react";
import { useMutation } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { prepLimits, prepToday } from "../../../../backend/src/services/practice-questions";
import { ErrorState } from "../../components/ui/RequestState";
import type { PrepExam, PrepService } from "./service";
import { prepStrings } from "./strings";

const strings = prepStrings.form;

interface Props {
  demo: boolean;
  service: PrepService;
  onCreated: (exam: PrepExam) => void;
  onCancel?: () => void;
}

export function ExamForm({ demo, service, onCreated, onCancel }: Props) {
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [date, setDate] = useState("");
  const [topics, setTopics] = useState([{ id: 0, name: "" }]);
  const nextId = useRef(1);
  const [submitted, setSubmitted] = useState(false);
  const create = useMutation({ mutationFn: service.create, onSuccess: onCreated, retry: false, gcTime: 0 });
  const names = topics.map(({ name }) => name.trim());
  const normalized = names.map((name) => name.toLowerCase());
  const topicErrors = names.map((name, i) =>
    !name ? strings.required : normalized.indexOf(normalized[i]) !== i ? strings.duplicate : undefined,
  );
  const today = prepToday();
  const invalidDate =
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    date < today ||
    Number.isNaN(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date;

  const fillExample = () => {
    setTitle(strings.sample.title);
    setSubject(strings.sample.subject);
    setDate(today);
    setTopics(strings.sample.topics.map((name) => ({ id: nextId.current++, name })));
    setSubmitted(false);
    create.reset();
  };

  return (
    <Paper withBorder p={{ base: "md", sm: "xl" }}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(true);
          if (create.isPending || !title.trim() || !subject.trim() || invalidDate || topicErrors.some(Boolean)) return;
          create.mutate({ title: title.trim(), subject: subject.trim(), date, topics: names });
        }}
      >
        <Stack>
          <Group justify="space-between">
            <Title order={2} fz="h3">
              {prepStrings.addExam}
            </Title>
            {demo && (
              <Button variant="subtle" onClick={fillExample} disabled={create.isPending}>
                {strings.example}
              </Button>
            )}
          </Group>
          <SimpleGrid cols={{ base: 1, sm: 3 }}>
            <TextInput
              label={strings.title}
              value={title}
              onChange={(e) => setTitle(e.currentTarget.value)}
              required
              maxLength={prepLimits.title}
              error={submitted && !title.trim() && strings.required}
            />
            <TextInput
              label={strings.subject}
              value={subject}
              onChange={(e) => setSubject(e.currentTarget.value)}
              required
              maxLength={prepLimits.subject}
              error={submitted && !subject.trim() && strings.required}
            />
            <TextInput
              label={strings.date}
              type="date"
              value={date}
              min={today}
              onChange={(e) => setDate(e.currentTarget.value)}
              required
              error={submitted && invalidDate && strings.invalidDate}
            />
          </SimpleGrid>
          <Stack gap="xs">
            <Title order={3} fz="md">
              {strings.topics}
            </Title>
            <Text size="sm" c="dimmed">
              {strings.hint}
            </Text>
            {topics.map(({ id, name }, index) => (
              <Group key={id} wrap="nowrap" align="flex-start" gap="xs">
                <TextInput
                  label={strings.topic(index + 1)}
                  required
                  flex={1}
                  miw={0}
                  value={name}
                  maxLength={prepLimits.topic}
                  error={submitted && topicErrors[index]}
                  onChange={(e) => {
                    const value = e.currentTarget.value;
                    setTopics(topics.map((item) => (item.id === id ? { ...item, name: value } : item)));
                  }}
                />
                <ActionIcon
                  mt="lg"
                  size="xl"
                  color="red"
                  variant="subtle"
                  aria-label={strings.remove(index + 1)}
                  disabled={topics.length === 1}
                  onClick={() => setTopics(topics.filter((item) => item.id !== id))}
                >
                  <IconTrash size={18} aria-hidden="true" />
                </ActionIcon>
              </Group>
            ))}
            <Button
              variant="light"
              w="fit-content"
              leftSection={<IconPlus size={16} aria-hidden="true" />}
              disabled={topics.length >= prepLimits.topics}
              onClick={() => setTopics([...topics, { id: nextId.current++, name: "" }])}
            >
              {strings.add}
            </Button>
          </Stack>
          {create.isError && <ErrorState message={strings.saveError} />}
          <Group justify="end">
            {onCancel && (
              <Button variant="default" onClick={onCancel} disabled={create.isPending}>
                {prepStrings.cancel}
              </Button>
            )}
            <Button type="submit" loading={create.isPending}>
              {strings.submit}
            </Button>
          </Group>
        </Stack>
      </form>
    </Paper>
  );
}
