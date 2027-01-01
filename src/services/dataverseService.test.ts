import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  activateAccount,
  activateActionItem,
  activateContact,
  activateIdea,
  activateImpact,
  activateMeetingSummary,
  activateProject,
  getAccounts,
  getActionItems,
  getCustomers,
  getImpacts,
  getMeetingSummaries,
  setTokenProvider,
} from "./dataverseService";

const BASE = "https://og-dv.crm.dynamics.com/api/data/v9.2";

interface Call {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: unknown;
}

let calls: Call[];

// Answer each request in turn with the next canned reply
function answerWith(...replies: { status?: number; body?: unknown }[]) {
  const queue = [...replies];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      calls.push({
        url,
        method: init.method ?? "GET",
        headers: init.headers as Record<string, string>,
        body: init.body ? JSON.parse(init.body as string) : undefined,
      });
      const reply = queue.shift() ?? { body: { value: [] } };
      const status = reply.status ?? 200;
      return {
        ok: status >= 200 && status < 300,
        status,
        json: async () => reply.body,
        text: async () => JSON.stringify(reply.body ?? ""),
      } as Response;
    })
  );
}

beforeEach(() => {
  calls = [];
  setTokenProvider(async () => "test-token");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("loading a list", () => {
  it("asks for pages, not a fixed top 100", async () => {
    answerWith({ body: { value: [] } });
    await getActionItems();
    expect(calls).toHaveLength(1);
    expect(calls[0].url).not.toContain("$top");
    expect(calls[0].headers.Prefer).toMatch(/odata\.maxpagesize=\d+/);
    expect(calls[0].headers.Authorization).toBe("Bearer test-token");
  });

  it("follows the next-page link until there are no more pages", async () => {
    answerWith(
      { body: { value: [{ tdvsp_name: "one" }], "@odata.nextLink": `${BASE}/tdvsp_actionitems?page=2` } },
      { body: { value: [{ tdvsp_name: "two" }], "@odata.nextLink": `${BASE}/tdvsp_actionitems?page=3` } },
      { body: { value: [{ tdvsp_name: "three" }] } }
    );
    const tasks = await getActionItems();
    expect(tasks.map((t) => t.tdvsp_name)).toEqual(["one", "two", "three"]);
    expect(calls.map((c) => c.url)).toEqual([
      expect.stringContaining("/tdvsp_actionitems?$select="),
      `${BASE}/tdvsp_actionitems?page=2`,
      `${BASE}/tdvsp_actionitems?page=3`,
    ]);
  });

  it("never sends the token to a next-page link on another host", async () => {
    answerWith({ body: { value: [{ tdvsp_name: "one" }], "@odata.nextLink": "https://elsewhere.example/steal" } });
    await expect(getActionItems()).rejects.toThrow(/unexpected/i);
    expect(calls).toHaveLength(1);
  });

  it("reports a failed load as an error, not as an empty list", async () => {
    answerWith({ status: 500, body: { error: { message: "boom" } } });
    await expect(getAccounts()).rejects.toThrow(/500/);
  });

  it("loads active records unless deactivated ones are asked for", async () => {
    answerWith({ body: { value: [] } }, { body: { value: [] } }, { body: { value: [] } }, { body: { value: [] } }, { body: { value: [] } });
    await getAccounts();
    await getAccounts(1);
    await getCustomers(1);
    await getImpacts(1);
    await getMeetingSummaries(1);
    expect(calls[0].url).toContain("statecode eq 0");
    for (const call of calls.slice(1)) expect(call.url).toContain("statecode eq 1");
  });
});

describe("restoring a deactivated record", () => {
  const cases: [string, (id: string) => Promise<void>, string][] = [
    ["account", activateAccount, "/accounts(abc)"],
    ["contact", activateContact, "/contacts(abc)"],
    ["task", activateActionItem, "/tdvsp_actionitems(abc)"],
    ["impact", activateImpact, "/tdvsp_impacts(abc)"],
    ["idea", activateIdea, "/tdvsp_ideas(abc)"],
    ["meeting", activateMeetingSummary, "/tdvsp_meetingsummaries(abc)"],
    ["project", activateProject, "/tdvsp_projects(abc)"],
  ];

  it.each(cases)("sets a %s back to active", async (_kind, activate, path) => {
    answerWith({ status: 204 });
    await activate("abc");
    expect(calls[0].method).toBe("PATCH");
    expect(calls[0].url).toBe(`${BASE}${path}`);
    expect(calls[0].body).toEqual({ statecode: 0 });
  });
});
