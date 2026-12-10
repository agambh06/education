import { DirectionProvider, MantineProvider } from "@mantine/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { prepLimits } from "../../../../backend/src/services/practice-questions";
import { commonStrings } from "../../shared/strings/common";
import { ExamPrepPage } from "./ExamPrepPage";
import type { PrepExam } from "./service";
import { prepStrings as strings } from "./strings";

const { form, material, practice, progress } = strings;
const date = "2099-11-19";
const exam: PrepExam = {
  id: "exam-1",
  date,
  title: form.sample.title,
  subject: form.sample.subject,
  topics: form.sample.topics.map((name, i) => ({
    id: String(i),
    name,
    text: null,
    correct: 0,
    attempted: 0,
    lastPracticedAt: null,
  })),
  history: [],
};

function openPage(demo = true) {
  const client = new QueryClient();
  const page = (userId: string) => (
    <QueryClientProvider client={client}>
      <DirectionProvider initialDirection="rtl">
        <MantineProvider env="test">
          <ExamPrepPage userId={userId} initialDemo={demo} />
        </MantineProvider>
      </DirectionProvider>
    </QueryClientProvider>
  );
  const view = render(page("student-1"));
  const user = userEvent.setup();
  const click = async (name: string) => user.click(await screen.findByRole("button", { name }));
  return { click, user, changeUser: () => view.rerender(page("student-2")) };
}

function input(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label, { exact: false, selector: "input, textarea" }), { target: { value } });
}

describe("independent student demo", () => {
  it("validates missing fields, dates and duplicate topics, then creates a trimmed exam by keyboard", async () => {
    const { click, user } = openPage();
    await click(form.submit);
    expect(screen.getAllByText(form.required)).toHaveLength(3);
    expect(screen.getByText(form.invalidDate)).toBeVisible();
    input(form.title, "  היסטוריה  ");
    input(form.subject, "היסטוריה");
    input(form.date, "2001-01-01");
    input(form.topic(1), "ימי הביניים");
    await click(form.add);
    input(form.topic(2), "  ימי הביניים ");
    await click(form.submit);
    expect(screen.getByText(form.duplicate)).toBeVisible();
    expect(screen.getByText(form.invalidDate)).toBeVisible();
    await click(form.remove(2));
    expect(screen.queryByText(form.duplicate)).toBeNull();
    input(form.date, date);
    await user.click(screen.getByLabelText(form.title, { exact: false }));
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("heading", { name: "ימי הביניים" })).toBeVisible();
    await click(practice.start);
    expect(await screen.findByText(practice.noQuestions)).toBeVisible();
    await click(material.add);
    expect(screen.queryByText(practice.noQuestions)).toBeNull();
    input(material.label("ימי הביניים"), "ימי הביניים באירופה");
    expect(screen.getByRole("button", { name: practice.start })).toBeDisabled();
    await click(material.save);
    expect(await screen.findByText(material.savedDemo)).toBeVisible();
    await click(practice.start);
    expect(await screen.findByText(/איזו מילה חסרה/)).toBeVisible();
    expect(screen.getByRole("radio", { name: "באירופה" })).toBeVisible();
  });

  it("validates, previews, replaces and removes plain text for the selected topic only, without network access", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { click, user } = openPage();
    await click(form.example);
    await click(form.submit);
    const [first, second] = form.sample.topics;
    const card = within(await screen.findByRole("region", { name: first }));
    await user.click(card.getByRole("button", { name: material.add }));
    const label = material.label(first);
    input(label, "   ");
    expect(card.getByText(material.required)).toBeVisible();
    input(label, "x".repeat(prepLimits.text + 1));
    expect(card.getByText(material.tooLong(prepLimits.text))).toBeVisible();
    expect(card.getByRole("button", { name: material.save })).toBeDisabled();
    const text = "קטע <b>חדש</b> לתרגול";
    input(label, text);
    await click(material.save);
    expect(await card.findByText(material.savedDemo)).toBeVisible();
    expect(card.getByText(text)).toBeVisible();
    expect(card.getByText(material.length(text.length, prepLimits.text))).toBeVisible();
    expect(within(screen.getByRole("region", { name: second })).getByText(material.empty)).toBeVisible();
    await click(material.edit);
    input(label, "טקסט מעודכן לתרגול");
    await click(material.save);
    expect(await card.findByText("טקסט מעודכן לתרגול")).toBeVisible();
    await click(material.remove);
    await click(material.confirmRemove);
    expect(await card.findByText(material.removed)).toBeVisible();
    expect(card.getByText(material.empty)).toBeVisible();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("grades one question at a time, explains mistakes, summarizes by topic and preserves partial restarts", async () => {
    const { click, user } = openPage();
    await click(form.example);
    await click(form.submit);
    await click(progress.title);
    expect(screen.getAllByText(progress.noAttempts)).toHaveLength(2);
    expect(screen.getByText(progress.noSessions)).toBeVisible();
    await click(practice.start);
    await click(practice.submit);
    expect(screen.getByText(practice.unanswered)).toBeVisible();
    expect(screen.queryByText(practice.next)).toBeNull();
    await user.click(screen.getByRole("radio", { name: "שתי חמישיות" }));
    await click(practice.submit);
    expect(await screen.findByText(practice.incorrect)).toBeVisible();
    expect(screen.getByText(practice.expected("שלוש שישיות"))).toBeVisible();
    expect(screen.getByText(/כשמחלקים את המונה/)).toBeVisible();
    await click(practice.next);
    expect(screen.getByText(practice.counter(2, 2))).toBeVisible();
    await user.click(screen.getByRole("radio", { name: "20" }));
    await click(practice.submit);
    expect(await screen.findByText(practice.correct)).toBeVisible();
    await click(practice.finish);
    expect(screen.getByText(practice.score(1, 2))).toBeVisible();
    expect(screen.getByText(practice.score(0, 1))).toBeVisible();
    expect(screen.getByText(practice.score(1, 1))).toBeVisible();
    expect(screen.getByText(practice.review)).toBeVisible();
    expect(screen.getByText("איזה שבר שווה לחצי?")).toBeVisible();
    await click(practice.restart);
    expect(await screen.findByText(practice.counter(1, 2))).toBeVisible();
    await user.click(screen.getByRole("radio", { name: "שלוש שישיות" }));
    await click(practice.submit);
    expect(await screen.findByText(practice.correct)).toBeVisible();
    await click(practice.exit);
    await click(progress.title);
    expect(await screen.findByText(progress.recommendation(["שברים"]))).toBeVisible();
    expect(screen.getAllByText(progress.limited)).toHaveLength(2);
    expect(screen.getByText(progress.finished)).toBeVisible();
    expect(screen.getByText(progress.partial(1, 2))).toBeVisible();
    expect(within(screen.getByRole("region", { name: "שברים" })).getByText(practice.score(1, 2))).toBeVisible();
  });
});

describe("student preparation API", () => {
  it("retries failed loads and never carries one student's material into another account or demo", async () => {
    const firstExam = { ...exam, topics: [{ ...exam.topics[0], text: "private data" }] };
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 500 }))
      .mockResolvedValueOnce(Response.json([firstExam]))
      .mockResolvedValueOnce(Response.json([]));
    vi.stubGlobal("fetch", fetchMock);
    const { click, changeUser } = openPage(false);
    expect(await screen.findByText(strings.loadError)).toBeVisible();
    await click(commonStrings.retry);
    expect(await screen.findByText("private data")).toBeVisible();
    changeUser();
    expect(screen.queryByText("private data")).toBeNull();
    expect(await screen.findByText(strings.empty)).toBeVisible();
    await click(strings.demo);
    expect(await screen.findByText(strings.demoNotice)).toBeVisible();
    expect(await screen.findByText(strings.empty)).toBeVisible();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/prep\/exams$/),
      expect.objectContaining({ credentials: "include", signal: expect.any(AbortSignal) }),
    );
  });

  it("uses the personal API and server feedback, recovering from a failed save and failed answer", async () => {
    const text = "טקסט ראשון לתרגול";
    const saved = { ...exam, topics: [{ ...exam.topics[0], text }] };
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json(exam, { status: 201 }))
      .mockResolvedValueOnce(Response.json([exam]))
      .mockResolvedValueOnce(new Response(null, { status: 500 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(Response.json([saved]))
      .mockResolvedValueOnce(
        Response.json({ id: "s1", questions: [{ id: "q1", topicId: "0", prompt: "שאלה", options: ["א", "ב", "ג"] }] }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ correct: true, correctIndex: 0, explanation: "הסבר מהשרת" }))
      .mockResolvedValueOnce(
        Response.json([
          {
            ...saved,
            topics: [{ ...saved.topics[0], correct: 4, attempted: 5, lastPracticedAt: "2026-01-01T12:00:00Z" }],
          },
        ]),
      );
    vi.stubGlobal("fetch", fetchMock);
    const { click, user } = openPage(false);
    expect(await screen.findByText(strings.empty)).toBeVisible();
    input(form.title, exam.title);
    input(form.subject, exam.subject);
    input(form.date, date);
    input(form.topic(1), exam.topics[0].name);
    await click(form.add);
    input(form.topic(2), exam.topics[1].name);
    await click(form.submit);
    const card = within(await screen.findByRole("region", { name: exam.topics[0].name }));
    await user.click(card.getByRole("button", { name: material.add }));
    input(material.label(exam.topics[0].name), text);
    await click(material.save);
    expect(await screen.findByText(material.saveError)).toBeVisible();
    expect(screen.getByDisplayValue(text)).toBeVisible();
    await click(material.save);
    expect(await screen.findByText(material.saved)).toBeVisible();
    await click(practice.start);
    await user.click(await screen.findByRole("radio", { name: "א" }));
    await click(practice.submit);
    expect(await screen.findByText(practice.saveError)).toBeVisible();
    await click(practice.submit);
    expect(await screen.findByText("הסבר מהשרת")).toBeVisible();
    await click(practice.finish);
    await click(practice.progress);
    expect(await screen.findByText(practice.score(4, 5))).toBeVisible();
    expect(screen.getByText(progress.strong)).toBeVisible();
    expect(screen.getByText(/תרגול אחרון/)).toBeVisible();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(10));
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/prep\/exams$/),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ title: exam.title, subject: exam.subject, date, topics: [...form.sample.topics] }),
      }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/prep\/topics\/0\/source$/),
      expect.objectContaining({ method: "PUT", body: JSON.stringify({ text }) }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/prep\/sessions\/s1\/attempts$/),
      expect.objectContaining({ method: "POST", body: JSON.stringify({ questionId: "q1", answerIndex: 0 }) }),
    );
  });
});
