import { expect, it, vi } from "vitest";
import { appConfig } from "../config";
import { ApiError, apiRequest } from "./apiClient";

it("preserves custom headers alongside the JSON default and forwards cancellation", async () => {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({ id: "synthetic" }));
  vi.stubGlobal("fetch", fetchMock);
  const signal = new AbortController().signal;
  await expect(
    apiRequest<{ id: string }>("/sample", {
      method: "POST",
      headers: new Headers({ "X-Request-ID": "demo" }),
      signal,
      body: "{}",
    }),
  ).resolves.toEqual({ id: "synthetic" });
  expect(fetchMock).toHaveBeenCalledWith(
    `${appConfig.apiUrl}/sample`,
    expect.objectContaining({ credentials: "include", signal, body: "{}" }),
  );
  const headers = new Headers(fetchMock.mock.calls[0]?.[1]?.headers);
  expect(headers.get("content-type")).toBe("application/json");
  expect(headers.get("x-request-id")).toBe("demo");
});

it("handles no-content responses, structured errors and non-JSON errors", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(Response.json({ message: "Denied" }, { status: 403 }))
      .mockResolvedValueOnce(new Response("Service unavailable", { status: 503 })),
  );
  await expect(apiRequest<void>("/sample")).resolves.toBeUndefined();
  await expect(apiRequest("/sample")).rejects.toMatchObject(new ApiError(403, "Denied"));
  await expect(apiRequest("/sample")).rejects.toMatchObject(new ApiError(503));
});
