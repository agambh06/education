import { MantineProvider } from "@mantine/core";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../../App";
import { assignmentDataStrings } from "../../components/assignments/strings";
import { navigationStrings } from "../../shared/strings/app";
import { commonStrings } from "../../shared/strings/common";
import { parentStrings } from "../parent/strings";
import { studentStrings } from "./strings";

function renderStudent(fetchData: (path: string) => Promise<Response>) {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (input) => {
      const path = String(input);
      if (path.endsWith("/auth/me")) {
        return Response.json({
          user: {
            id: "student-account",
            role: "STUDENT",
            firstName: "Test",
            lastName: "Student",
            email: "student@example.test",
          },
        });
      }
      return fetchData(path);
    }),
  );
  render(
    <MantineProvider env="test">
      <App />
    </MantineProvider>,
  );
  return userEvent.setup();
}

describe("assignment and exam request states", () => {
  it("distinguishes loading from empty results on the student overview and on both pages", async () => {
    let finish: () => void = () => undefined;
    const ready = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const user = renderStudent(async () => {
      await ready;
      return Response.json([]);
    });
    expect(await screen.findByText(assignmentDataStrings.loading)).toBeVisible();
    expect(screen.getByText(studentStrings.examsLoading)).toBeVisible();
    expect(screen.queryByText(studentStrings.completionSummary(0, 0))).not.toBeInTheDocument();
    expect(screen.queryByText(assignmentDataStrings.empty)).not.toBeInTheDocument();
    finish();
    expect(await screen.findByText(assignmentDataStrings.empty)).toBeVisible();
    expect(await screen.findByText(studentStrings.examsEmpty)).toBeVisible();
    await user.click(screen.getByText(navigationStrings.assignments));
    expect(screen.getByText(assignmentDataStrings.empty)).toBeVisible();
    await user.click(screen.getByText(navigationStrings.exams));
    expect(screen.getByText(parentStrings.exams.empty)).toBeVisible();
    await user.click(screen.getByText(navigationStrings.overview));
    await user.click(screen.getByRole("button", { name: studentStrings.openPrep }));
    expect(screen.queryByText(studentStrings.taskHeading)).not.toBeInTheDocument();
  });

  it.each([
    [navigationStrings.assignments, assignmentDataStrings.loadError, assignmentDataStrings.empty],
    [navigationStrings.exams, parentStrings.exams.loadError, parentStrings.exams.empty],
  ])("retries only the failed %s request", async (page, loadError, empty) => {
    const failures = new Set<string>();
    const fetchData = vi.fn(async (path: string) => {
      if (failures.has(path)) return Response.json([]);
      failures.add(path);
      return new Response(null, { status: 503 });
    });
    const user = renderStudent(fetchData);
    expect(await screen.findByText(assignmentDataStrings.loadError)).toBeVisible();
    expect(await screen.findByText(studentStrings.examsError)).toBeVisible();
    await user.click(screen.getByText(page));
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(loadError);
    await user.click(within(alert).getByRole("button", { name: commonStrings.retry }));
    expect(await screen.findByText(empty)).toBeVisible();
    expect(fetchData).toHaveBeenCalledTimes(3);
  });

  it("does not treat access denial as a transient outage", async () => {
    const user = renderStudent(async () => new Response(null, { status: 403 }));
    await user.click(await screen.findByText(navigationStrings.assignments));
    expect(await screen.findByText(assignmentDataStrings.denied)).toBeVisible();
    expect(screen.queryByText(commonStrings.retry)).not.toBeInTheDocument();
    expect(screen.queryByText(assignmentDataStrings.empty)).not.toBeInTheDocument();
  });

  it("keeps an incomplete task visible when saving fails and allows a second attempt", async () => {
    const task = {
      id: "task",
      studentId: "student",
      studentName: "Test",
      subject: "Math",
      teacher: "Teacher",
      title: "Practice",
      dueAt: "2026-11-20T09:00:00Z",
      status: "TODO",
      description: "A test",
    };
    let first = true;
    const user = renderStudent(async (path) => {
      if (path.endsWith("/assignments")) return Response.json([task]);
      if (path.endsWith("/complete")) {
        if (!first) return Response.json({ ...task, status: "COMPLETED" });
        first = false;
        return new Response(null, { status: 500 });
      }
      return Response.json([]);
    });
    await user.click(await screen.findByRole("button", { name: commonStrings.done }));
    expect(await screen.findByText(assignmentDataStrings.completeError)).toBeVisible();
    expect(screen.getByText(task.title)).toBeVisible();
    await user.click(screen.getByRole("button", { name: commonStrings.done }));
    expect(await screen.findByText(studentStrings.completionSummary(1, 1))).toBeVisible();
    expect(screen.queryByText(assignmentDataStrings.completeError)).not.toBeInTheDocument();
  });
});
