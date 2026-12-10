import { Alert, Button, Group, Paper, Progress, Radio, Stack, Text, Title } from "@mantine/core";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { ErrorState } from "../../components/ui/RequestState";
import { ApiError } from "../../services/apiClient";
import type { PracticeFeedback, PrepExam, PrepQuestion, PrepService, PrepSession } from "./service";
import { prepStrings } from "./strings";

const strings = prepStrings.practice;
type Result = { question: PrepQuestion; feedback: PracticeFeedback };

interface Props {
  exam: PrepExam;
  session: PrepSession;
  service: PrepService;
  onExit: (showProgress: boolean) => void;
  onRestart: () => void;
  restarting: boolean;
}

export function PracticeSession({ exam, session, service, onExit, onRestart, restarting }: Props) {
  const [results, setResults] = useState<Result[]>([]);
  const [choice, setChoice] = useState("");
  const [unanswered, setUnanswered] = useState(false);
  const question = session.questions[results.length];
  const answer = useMutation({
    mutationFn: (index: number) => service.answer(session.id, question.id, index),
    retry: false,
    gcTime: 0,
  });
  const feedback = answer.data;
  const skipped = exam.topics.filter((topic) => !session.questions.some((item) => item.topicId === topic.id));

  return (
    <Paper withBorder p={{ base: "md", sm: "xl" }}>
      <Stack gap="lg">
        {skipped.length > 0 && (
          <Text size="sm" c="dimmed">
            {strings.skipped(skipped.map((topic) => topic.name))}
          </Text>
        )}
        {question ? (
          <Stack>
            <Group justify="space-between">
              <Text fw={700}>{exam.topics.find((topic) => topic.id === question.topicId)?.name}</Text>
              <Text size="sm">{strings.counter(results.length + 1, session.questions.length)}</Text>
            </Group>
            <Progress
              aria-label={strings.counter(results.length + 1, session.questions.length)}
              value={((results.length + 1) / session.questions.length) * 100}
            />
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (feedback || answer.isPending || restarting) return;
                if (!choice) setUnanswered(true);
                else answer.mutate(Number(choice));
              }}
            >
              <Stack>
                <Radio.Group
                  key={question.id}
                  label={question.prompt}
                  value={choice}
                  styles={{ label: { fontSize: "var(--mantine-font-size-lg)", fontWeight: 700 } }}
                  error={unanswered && strings.unanswered}
                  onChange={(value) => {
                    setChoice(value);
                    setUnanswered(false);
                  }}
                >
                  <Stack gap="xs" mt="sm">
                    {question.options.map((option, index) => (
                      <Radio
                        key={option}
                        label={option}
                        styles={{ labelWrapper: { minWidth: 0 }, label: { overflowWrap: "anywhere" } }}
                        value={String(index)}
                        py="sm"
                        disabled={answer.isPending || Boolean(feedback) || restarting}
                      />
                    ))}
                  </Stack>
                </Radio.Group>
                {answer.isError && (
                  <ErrorState
                    message={
                      answer.error instanceof ApiError && answer.error.status === 409
                        ? strings.alreadyAnswered
                        : strings.saveError
                    }
                  />
                )}
                {feedback ? (
                  <>
                    <Alert
                      color={feedback.correct ? "teal" : "orange"}
                      role="status"
                      title={feedback.correct ? strings.correct : strings.incorrect}
                    >
                      {!feedback.correct && (
                        <Text fw={600}>{strings.expected(question.options[feedback.correctIndex])}</Text>
                      )}
                      <Text>{feedback.explanation}</Text>
                    </Alert>
                    <Button
                      disabled={restarting}
                      onClick={() => {
                        setResults([...results, { question, feedback }]);
                        answer.reset();
                        setChoice("");
                      }}
                    >
                      {results.length + 1 === session.questions.length ? strings.finish : strings.next}
                    </Button>
                  </>
                ) : (
                  <Button type="submit" loading={answer.isPending} disabled={restarting}>
                    {strings.submit}
                  </Button>
                )}
              </Stack>
            </form>
          </Stack>
        ) : (
          <SessionSummary exam={exam} results={results} />
        )}
        <Group justify="space-between">
          <Button
            variant={question ? "subtle" : "filled"}
            onClick={() => onExit(!question)}
            disabled={restarting || answer.isPending}
          >
            {question ? strings.exit : strings.progress}
          </Button>
          <Button variant="light" onClick={onRestart} loading={restarting} disabled={answer.isPending}>
            {strings.restart}
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
}

function SessionSummary({ exam, results }: { exam: PrepExam; results: Result[] }) {
  const review = results.filter((item) => !item.feedback.correct);
  return (
    <Stack aria-live="polite">
      <Title order={2}>{strings.summary}</Title>
      <Text fw={700}>{strings.score(results.length - review.length, results.length)}</Text>
      {exam.topics.map((topic) => {
        const items = results.filter((item) => item.question.topicId === topic.id);
        return items.length ? (
          <Group key={topic.id} justify="space-between">
            <Text>{topic.name}</Text>
            <Text>{strings.score(items.filter((item) => item.feedback.correct).length, items.length)}</Text>
          </Group>
        ) : null;
      })}
      {review.length ? (
        <Title order={3} fz="lg">
          {strings.review}
        </Title>
      ) : (
        <Text>{strings.allCorrect}</Text>
      )}
      {review.map(({ question, feedback }) => (
        <Paper key={question.id} withBorder p="md">
          <Text fw={600}>{question.prompt}</Text>
          <Text>{strings.expected(question.options[feedback.correctIndex])}</Text>
          <Text size="sm" c="dimmed">
            {feedback.explanation}
          </Text>
        </Paper>
      ))}
    </Stack>
  );
}
