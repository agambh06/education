import { DirectionProvider, MantineProvider } from "@mantine/core";
import { Notifications, notifications } from "@mantine/notifications";
import { onlineManager } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import App from "../../App";
import { prepStrings } from "../../features/exam-prep/strings";
import { appStrings, navigationStrings } from "../../shared/strings/app";
import { commonStrings } from "../../shared/strings/common";
import { schoolStructureStrings } from "../../shared/strings/schoolStructure";
import { studentStrings } from "../student/strings";
import { authStrings } from "./strings";

const profile = {
  id: "new-student",
  email: "demo@example.test",
  firstName: "Demo",
  lastName: "Student",
  role: "STUDENT",
};
function start(fetchMock: typeof fetch) {
  vi.stubGlobal("fetch", fetchMock);
  render(
    <DirectionProvider initialDirection="rtl">
      <MantineProvider env="test">
        <Notifications />
        <App />
      </MantineProvider>
    </DirectionProvider>,
  );
  return userEvent.setup();
}

afterEach(() => {
  notifications.clean();
  onlineManager.setOnline(true);
});

it("offers local practice during an outage without sending demo material or requiring a parent", async () => {
  onlineManager.setOnline(false);
  const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("offline"));
  const user = start(fetchMock);
  await user.click(await screen.findByRole("button", { name: authStrings.tryDemo }));
  expect(await screen.findByText(prepStrings.demoNotice)).toBeVisible();
  expect(await screen.findByRole("button", { name: prepStrings.form.example })).toBeEnabled();
  expect(screen.queryByText(prepStrings.exitDemo)).toBeNull();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  await user.click(screen.getByText(authStrings.backToLogin));
  expect(await screen.findByText(authStrings.sessionError)).toBeVisible();
});

it("registers an independent student, opens private exam prep, and returns to login after logout", async () => {
  const fetchMock = vi.fn<typeof fetch>(async (url) => {
    if (String(url).endsWith("/auth/me")) return new Response(null, { status: 401 });
    if (String(url).endsWith("/auth/register")) return Response.json({ user: profile }, { status: 201 });
    if (String(url).endsWith("/auth/logout")) return new Response(null, { status: 204 });
    return Response.json([]);
  });
  const user = start(fetchMock);
  await user.click(await screen.findByRole("button", { name: authStrings.switchToRegister }));
  expect(screen.getByRole("radio", { name: authStrings.student })).toBeChecked();
  for (const [label, value] of [
    [authStrings.firstName, profile.firstName],
    [authStrings.lastName, profile.lastName],
    [authStrings.email, profile.email],
    [authStrings.password, "test-password"],
  ]) {
    fireEvent.change(screen.getByLabelText(label, { exact: false }), { target: { value } });
  }
  await user.click(screen.getByRole("button", { name: authStrings.register }));
  expect(await screen.findByRole("heading", { name: studentStrings.title })).toBeVisible();
  const registration = fetchMock.mock.calls.find(([url]) => String(url).endsWith("/auth/register"));
  expect(JSON.parse(String(registration?.[1]?.body))).toEqual({
    firstName: profile.firstName,
    lastName: profile.lastName,
    email: profile.email,
    password: "test-password",
    role: "STUDENT",
  });
  expect(fetchMock.mock.calls.some(([url]) => /\/(classes|students|parent\/children)$/.test(String(url)))).toBe(false);
  await user.click(screen.getByRole("button", { name: navigationStrings.examPrep }));
  expect(await screen.findByText(prepStrings.empty)).toBeVisible();
  expect(screen.queryByText(prepStrings.demoNotice)).toBeNull();
  await user.click(screen.getByRole("button", { name: appStrings.logout }));
  expect(await screen.findByText(authStrings.title)).toBeVisible();
  expect(screen.queryByText(prepStrings.empty)).toBeNull();
});

it("recovers from session errors and presents a localized failed-login message", async () => {
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
    .mockResolvedValueOnce(Response.json({ message: "internal detail" }, { status: 401 }));
  const user = start(fetchMock);
  await user.click(await screen.findByRole("button", { name: commonStrings.retry }));
  await screen.findByText(authStrings.title);
  fireEvent.change(screen.getByLabelText(authStrings.email, { exact: false }), { target: { value: profile.email } });
  fireEvent.change(screen.getByLabelText(authStrings.password, { exact: false }), {
    target: { value: "test-password" },
  });
  await user.click(screen.getByRole("button", { name: authStrings.login }));
  expect(await screen.findByText(authStrings.wrongCredentials)).toBeVisible();
  expect(screen.queryByText("internal detail")).toBeNull();
});

it("loads teacher classes only when needed and retries a failed request", async () => {
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ user: { ...profile, role: "TEACHER" } }))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json([{ id: "a", name: "Synthetic class", studentCount: 2 }]));
  const user = start(fetchMock);
  expect(await screen.findByText(schoolStructureStrings.loadError)).toBeVisible();
  await user.click(screen.getByRole("button", { name: commonStrings.retry }));
  expect(await screen.findByText("Synthetic class")).toBeVisible();
  await waitFor(() => expect(screen.queryByText(schoolStructureStrings.loadError)).toBeNull());
  expect(fetchMock.mock.calls.map(([url]) => String(url).split("/").at(-1))).toEqual(["me", "classes", "classes"]);
});

it("keeps the session visible when logout fails and permits another attempt", async () => {
  let attempts = 0;
  const user = start(
    vi.fn<typeof fetch>(async (url) => {
      if (String(url).endsWith("/auth/me")) return Response.json({ user: profile });
      if (String(url).endsWith("/auth/logout")) return new Response(null, { status: ++attempts === 1 ? 503 : 204 });
      return Response.json([]);
    }),
  );
  await user.click(await screen.findByRole("button", { name: appStrings.logout }));
  expect(await screen.findByText(authStrings.logoutError)).toBeVisible();
  expect(screen.queryByText(authStrings.title)).toBeNull();
  await user.click(screen.getByRole("button", { name: appStrings.logout }));
  expect(await screen.findByText(authStrings.title)).toBeVisible();
  expect(attempts).toBe(2);
});
