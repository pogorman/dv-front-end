import { describe, expect, it, vi } from "vitest";
import { answerSignIn, findTokenExchange } from "./signInExchange";

// The sign-in card the agent sends when it needs to know who the user is
const signInCard = {
  type: "message",
  from: { role: "bot" },
  attachments: [
    {
      contentType: "application/vnd.microsoft.card.oauth",
      content: {
        connectionName: "agent-connection",
        tokenExchangeResource: { id: "exchange-1", uri: "api://app/scope" },
      },
    },
  ],
};

describe("findTokenExchange", () => {
  it("finds the silent sign-in the agent's card asks for", () => {
    expect(findTokenExchange(signInCard)).toEqual({ id: "exchange-1", connectionName: "agent-connection" });
  });

  it("ignores an ordinary message", () => {
    const message = { type: "message", from: { role: "bot" }, text: "Hello" };
    expect(findTokenExchange(message)).toBeNull();
  });

  it("ignores a sign-in card that can't be answered silently", () => {
    const card = {
      ...signInCard,
      attachments: [{ contentType: "application/vnd.microsoft.card.oauth", content: { connectionName: "agent-connection" } }],
    };
    expect(findTokenExchange(card)).toBeNull();
  });

  it("ignores a card that didn't come from the agent", () => {
    expect(findTokenExchange({ ...signInCard, from: { role: "user" } })).toBeNull();
  });

  it("ignores a missing activity", () => {
    expect(findTokenExchange(undefined)).toBeNull();
  });
});

describe("answerSignIn", () => {
  const request = { id: "exchange-1", connectionName: "agent-connection" };

  it("sends the user's token to the agent and reports that the user is signed in", async () => {
    const post = vi.fn().mockResolvedValue("activity-7");

    const isSignedIn = await answerSignIn(request, async () => "user-token", post);

    expect(isSignedIn).toBe(true);
    expect(post).toHaveBeenCalledWith({
      type: "invoke",
      name: "signin/tokenExchange",
      value: { id: "exchange-1", connectionName: "agent-connection", token: "user-token" },
    });
  });

  it("sends nothing when there is no token, so the card is shown", async () => {
    const post = vi.fn();

    expect(await answerSignIn(request, async () => null, post)).toBe(false);
    expect(post).not.toHaveBeenCalled();
  });

  it("reports failure when the agent doesn't take the token", async () => {
    expect(await answerSignIn(request, async () => "user-token", vi.fn().mockResolvedValue("retry"))).toBe(false);
  });

  it("reports failure when the token can't be sent", async () => {
    const post = vi.fn().mockRejectedValue(new Error("offline"));

    expect(await answerSignIn(request, async () => "user-token", post)).toBe(false);
  });
});
