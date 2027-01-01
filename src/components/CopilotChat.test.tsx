import { useState } from "react";
import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Stands in for the real chat, and counts how many conversations have been started
const conversations = vi.hoisted(() => ({ started: 0 }));
vi.mock("./CopilotChatBody", () => ({
  default: function FakeChat() {
    const [number] = useState(() => ++conversations.started);
    return <div>Conversation {number}</div>;
  },
}));

import { renderInApp } from "../test/render";
import { CopilotChat } from "./CopilotChat";

beforeEach(() => {
  conversations.started = 0;
});

describe("chat", () => {
  it("is only a rocket until it is used", () => {
    renderInApp(<CopilotChat />);
    expect(screen.getByRole("button", { name: "Open chat" })).toBeInTheDocument();
    expect(screen.queryByText(/Conversation/)).not.toBeInTheDocument();
    expect(conversations.started).toBe(0);
  });

  it("opens when the rocket is clicked", async () => {
    renderInApp(<CopilotChat />);
    fireEvent.click(screen.getByRole("button", { name: "Open chat" }));
    expect(await screen.findByText("Conversation 1")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open chat" })).not.toBeInTheDocument();
  });

  it("keeps the conversation when the window is closed and opened again", async () => {
    renderInApp(<CopilotChat />);
    fireEvent.click(screen.getByRole("button", { name: "Open chat" }));
    await screen.findByText("Conversation 1");

    fireEvent.click(screen.getByRole("button", { name: "Close chat" }));
    fireEvent.click(screen.getByRole("button", { name: "Open chat" }));

    expect(screen.getByText("Conversation 1")).toBeInTheDocument();
    expect(conversations.started).toBe(1);
  });

  it("starts over when the conversation is cleared", async () => {
    renderInApp(<CopilotChat />);
    fireEvent.click(screen.getByRole("button", { name: "Open chat" }));
    await screen.findByText("Conversation 1");

    fireEvent.click(screen.getByRole("button", { name: "Clear conversation" }));

    expect(await screen.findByText("Conversation 2")).toBeInTheDocument();
    expect(screen.queryByText("Conversation 1")).not.toBeInTheDocument();
  });
});
