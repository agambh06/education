import { MantineProvider } from "@mantine/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { AuthUser } from "../../services/authService";
import { commonStrings } from "../../shared/strings/common";
import type { Conversation, ConversationMessage } from "../../types/domain";
import { MessagesPage } from "./MessagesPage";
import { parentStrings } from "./strings";

const strings = parentStrings.messages;
const account: AuthUser = { id: "me", firstName: "Test", lastName: "Parent", email: "me@example.test", role: "PARENT" };
const conversations: Conversation[] = ["Levi", "Cohen"].map((name, index) => ({
  id: `chat-${index}`,
  members: [{ userId: name, user: { id: name, firstName: "Test", lastName: name } }],
  updatedAt: "2026-11-20T19:00:00Z",
  messages: [],
}));
const sent: ConversationMessage = {
  id: "msg",
  conversationId: "chat-0",
  senderId: account.id,
  sender: account,
  body: "שלום",
  createdAt: "2026-11-20T19:01:00Z",
};

function pendingResponse() {
  let resolve: (value: Response) => void = () => undefined;
  const promise = new Promise<Response>((respond) => {
    resolve = respond;
  });
  return { promise, resolve };
}

function renderPage(fetchMock: typeof fetch) {
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient();
  const page = (user: AuthUser) => (
    <MantineProvider env="test">
      <QueryClientProvider client={client}>
        <MessagesPage user={user} />
      </QueryClientProvider>
    </MantineProvider>
  );
  const { rerender } = render(page(account));
  return { user: userEvent.setup(), changeUser: (user: AuthUser) => rerender(page(user)) };
}

describe("messages", () => {
  it("distinguishes pending, failed and empty conversation lists and supports retry", async () => {
    const pending = pendingResponse();
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValueOnce(Response.json([]));
    const { user } = renderPage(fetchMock);
    expect(screen.getByText(strings.loading)).toBeVisible();
    pending.resolve(new Response(null, { status: 500 }));
    expect(await screen.findByRole("alert")).toHaveTextContent(strings.error);
    await user.click(screen.getByRole("button", { name: commonStrings.retry }));
    expect(await screen.findByText(strings.empty)).toBeVisible();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("keeps unsent text on failure, trims sends, updates the preview and clears only on success", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json(conversations))
      .mockResolvedValueOnce(Response.json([]))
      .mockRejectedValueOnce(new TypeError("offline"))
      .mockResolvedValueOnce(Response.json(sent, { status: 201 }));
    const { user } = renderPage(fetchMock);
    const draft = await screen.findByRole("textbox", { name: strings.compose });
    expect(screen.getByText(strings.emptyMessages)).toBeVisible();
    const send = screen.getByRole("button", { name: strings.send });
    expect(send.querySelector("svg.tabler-icon-send")).toHaveAttribute("aria-hidden", "true");
    await user.type(draft, "  ");
    expect(send).toBeDisabled();
    await user.type(draft, sent.body);
    await user.click(send);
    expect(await screen.findByText(strings.sendError)).toBeVisible();
    expect(draft).toHaveValue(`  ${sent.body}`);
    await user.click(send);
    expect(await within(screen.getByRole("log")).findByText(sent.body)).toBeVisible();
    expect(screen.getByRole("button", { name: /Test Levi/ })).toHaveTextContent(sent.body);
    expect(draft).toHaveValue("");
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/messages\/conversations\/chat-0\/messages$/),
      expect.objectContaining({ credentials: "include", method: "POST", body: JSON.stringify({ body: sent.body }) }),
    );
  });

  it("cancels a stale thread read and never carries a draft between recipients", async () => {
    const pending = pendingResponse();
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json(conversations))
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json([sent]));
    const { user } = renderPage(fetchMock);
    expect(await screen.findByText(strings.loadingMessages)).toBeVisible();
    await user.click(screen.getByRole("button", { name: /Test Cohen/ }));
    expect(await screen.findByText(strings.emptyMessages)).toBeVisible();
    expect(fetchMock.mock.calls[1][1]?.signal?.aborted).toBe(true);
    pending.resolve(Response.json([sent]));
    await user.type(screen.getByRole("textbox"), "private");
    expect(screen.queryByText(sent.body)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Test Levi/ }));
    expect(await screen.findByText(sent.body)).toBeVisible();
    expect(screen.getByRole("textbox")).toHaveValue("");
    await user.type(screen.getByRole("searchbox"), "missing");
    expect(screen.getByText(strings.noResults)).toBeVisible();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("retries a failed thread read and hides all thread data when the identity changes", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json(conversations))
      .mockResolvedValueOnce(new Response(null, { status: 500 }))
      .mockResolvedValueOnce(Response.json([sent]))
      .mockResolvedValueOnce(Response.json([]));
    const { user, changeUser } = renderPage(fetchMock);
    expect(await screen.findByText(strings.messagesError)).toBeVisible();
    await user.click(screen.getByRole("button", { name: commonStrings.retry }));
    expect(await screen.findByText(sent.body)).toBeVisible();
    changeUser({ ...account, id: "other" });
    expect(screen.queryByText(sent.body)).not.toBeInTheDocument();
    expect(await screen.findByText(strings.empty)).toBeVisible();
  });

  it("hides messages and prevents sending when a membership is revoked", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json(conversations))
      .mockResolvedValueOnce(Response.json([sent]))
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(new Response(null, { status: 404 }));
    const { user } = renderPage(fetchMock);
    expect(await screen.findByText(sent.body)).toBeVisible();
    await user.type(screen.getByRole("textbox"), "draft{Enter}");
    expect(await screen.findByText(strings.noAccess)).toBeVisible();
    expect(screen.queryByText(sent.body)).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: commonStrings.retry }));
    await waitFor(() => expect(screen.getByText(strings.empty)).toBeVisible());
  });
});
