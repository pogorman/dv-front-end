import { describe, expect, it } from "vitest";
import { localDate, stampLocalDate } from "./localDateStamp";

describe("localDate", () => {
  it("is the day on the user's own calendar, as year-month-day", () => {
    // 11:30 at night on 31 December, local time: already 1 January in UTC for anyone west of Greenwich
    expect(localDate(new Date(2026, 11, 31, 23, 30))).toBe("2026-12-31");
  });

  it("pads a single-digit month and day", () => {
    expect(localDate(new Date(2027, 0, 5, 9, 0))).toBe("2027-01-05");
  });
});

describe("stampLocalDate", () => {
  const message = {
    type: "DIRECT_LINE/POST_ACTIVITY",
    payload: { activity: { type: "message", text: "What is due today?", channelData: { clientActivityID: "abc" } } },
  };

  it("adds the user's date to a message on its way to the agent", () => {
    const stamped = stampLocalDate(message, "2026-12-31") as typeof message;

    expect(stamped.payload.activity.channelData).toEqual({ clientActivityID: "abc", localDate: "2026-12-31" });
    expect(stamped.payload.activity.text).toBe("What is due today?");
  });

  it("adds it to a message that carries nothing else", () => {
    const bare = { type: "DIRECT_LINE/POST_ACTIVITY", payload: { activity: { type: "message", text: "Hi" } } };

    expect(stampLocalDate(bare, "2026-12-31")).toEqual({
      type: "DIRECT_LINE/POST_ACTIVITY",
      payload: { activity: { type: "message", text: "Hi", channelData: { localDate: "2026-12-31" } } },
    });
  });

  it("does not change the message it was given", () => {
    stampLocalDate(message, "2026-12-31");

    expect(message.payload.activity.channelData).toEqual({ clientActivityID: "abc" });
  });

  it("leaves everything that isn't an outgoing message alone", () => {
    const incoming = { type: "DIRECT_LINE/INCOMING_ACTIVITY", payload: { activity: { type: "message", text: "Hello" } } };
    const noActivity = { type: "DIRECT_LINE/POST_ACTIVITY" };

    expect(stampLocalDate(incoming, "2026-12-31")).toBe(incoming);
    expect(stampLocalDate(noActivity, "2026-12-31")).toBe(noActivity);
    expect(stampLocalDate(undefined, "2026-12-31")).toBeUndefined();
  });
});
