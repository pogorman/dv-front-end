import { afterEach, describe, expect, it, vi } from "vitest";
import { copilotConfig } from "../auth/msalConfig";
import { fetchDirectLineToken } from "./copilotService";

function answer(status: number, body: unknown) {
  const fetchMock = vi.fn(async () => ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchDirectLineToken", () => {
  it("asks the agent's own token endpoint, and sends no secret", async () => {
    const fetchMock = answer(200, { token: "short-lived", expires_in: 3600, conversationId: "abc" });
    await expect(fetchDirectLineToken()).resolves.toBe("short-lived");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit | undefined];
    expect(url).toBe(copilotConfig.tokenEndpoint);
    expect(url).toMatch(/^https:\/\/[\w.-]+\.environment\.api\.powerplatform\.com\/powervirtualagents\//);
    expect(JSON.stringify(init ?? {})).not.toMatch(/authorization|bearer/i);
  });

  it("fails plainly when the endpoint refuses", async () => {
    answer(403, {});
    await expect(fetchDirectLineToken()).rejects.toThrow(/403/);
  });

  it("fails plainly when the answer has no token in it", async () => {
    answer(200, {});
    await expect(fetchDirectLineToken()).rejects.toThrow(/token/i);
  });
});
