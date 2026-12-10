import { Alert, Button, Flex, Group, NativeSelect, SimpleGrid, Stack, Text, Title } from "@mantine/core";
import { IconPlus, IconSchool } from "@tabler/icons-react";
import { useState } from "react";
import { PageHeader } from "../../components/ui/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/RequestState";
import { ApiError } from "../../services/apiClient";
import { ExamForm } from "./ExamForm";
import { ExamProgress } from "./ExamProgress";
import { PracticeSession } from "./PracticeSession";
import { prepStrings as strings } from "./strings";
import { TopicMaterial } from "./TopicMaterial";
import { useExamPrep } from "./useExamPrep";

const examDate = new Intl.DateTimeFormat("he-IL", { dateStyle: "medium", timeZone: "UTC" });

export function ExamPrepPage({ userId, initialDemo = false }: { userId: string; initialDemo?: boolean }) {
  const [demo, setDemo] = useState(initialDemo);
  return (
    <Stack dir="rtl" miw={0} style={{ overflowWrap: "anywhere" }}>
      <PageHeader
        {...strings.header}
        titleIcon={<IconSchool aria-hidden="true" size={26} />}
        action={
          !initialDemo && (
            <Button variant="subtle" onClick={() => setDemo(!demo)}>
              {demo ? strings.exitDemo : strings.demo}
            </Button>
          )
        }
      />
      {demo && <Alert color="orange">{strings.demoNotice}</Alert>}
      <ExamWorkspace key={`${userId}:${demo}`} userId={userId} demo={demo} />
    </Stack>
  );
}

function ExamWorkspace({ userId, demo }: { userId: string; demo: boolean }) {
  const state = useExamPrep(userId, demo);
  const { exams, exam, start, session, service } = state;
  const [editingTopic, setEditingTopic] = useState<string>();
  const busy = start.isPending || Boolean(editingTopic);
  if (exams.isPending) return <LoadingState message={strings.loading} />;
  if (exams.isError) return <ErrorState message={strings.loadError} onRetry={() => void exams.refetch()} />;
  if (!exam || state.adding) {
    return (
      <>
        {!exam && <EmptyState message={strings.empty} />}
        <ExamForm
          demo={demo}
          service={service}
          onCreated={state.onCreated}
          onCancel={exam ? () => state.setAdding(false) : undefined}
        />
      </>
    );
  }
  const startPractice = () => start.mutate(exam.id);
  const startError = start.isError && (
    <ErrorState
      message={
        start.error instanceof ApiError && start.error.status === 422
          ? strings.practice.noQuestions
          : strings.practice.startError
      }
    />
  );
  if (session) {
    return (
      <>
        {startError}
        <PracticeSession
          key={session.id}
          exam={exam}
          service={service}
          session={session}
          onExit={state.exitSession}
          onRestart={startPractice}
          restarting={start.isPending}
        />
      </>
    );
  }

  return (
    <Stack gap="lg">
      <Flex direction={{ base: "column", sm: "row" }} align={{ base: "stretch", sm: "end" }} gap="sm">
        <NativeSelect
          label={strings.selectExam}
          value={exam.id}
          flex={1}
          miw={0}
          disabled={busy}
          onChange={(event) => state.select(event.currentTarget.value)}
          data={exams.data.map((item) => ({
            value: item.id,
            label: strings.examLabel(item.title, item.subject, examDate.format(new Date(item.date))),
          }))}
        />
        <Button
          variant="light"
          leftSection={<IconPlus size={18} aria-hidden="true" />}
          disabled={busy}
          onClick={() => state.setAdding(true)}
        >
          {strings.addExam}
        </Button>
      </Flex>
      <Group justify="space-between">
        <Button onClick={startPractice} loading={start.isPending} disabled={busy}>
          {strings.practice.start}
        </Button>
        <Button variant="default" disabled={busy} onClick={() => state.setShowProgress(!state.showProgress)}>
          {state.showProgress ? strings.material.title : strings.progress.title}
        </Button>
      </Group>
      {startError}
      {state.showProgress ? (
        exams.isFetching ? (
          <LoadingState message={strings.loading} />
        ) : (
          <ExamProgress exam={exam} />
        )
      ) : (
        <Stack gap="sm">
          <Title order={2} fz="h3">
            {strings.material.title}
          </Title>
          <Text c="dimmed" size="sm">
            {strings.material.hint}
          </Text>
          <SimpleGrid cols={{ base: 1, md: 2 }}>
            {exam.topics.map((topic) => (
              <TopicMaterial
                key={topic.id}
                topic={topic}
                demo={demo}
                service={service}
                onSaved={state.refresh}
                disabled={busy && editingTopic !== topic.id}
                onEdit={(active) => {
                  if (active) start.reset();
                  setEditingTopic(active ? topic.id : undefined);
                }}
              />
            ))}
          </SimpleGrid>
        </Stack>
      )}
    </Stack>
  );
}
