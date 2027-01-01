import { describe, expect, it, vi } from "vitest";
import { steadyConnection } from "./steadyConnection";

type Observer = { next?: (value: string) => void };

// Stands in for a Direct Line connection: subscribing to activity$ is what opens it
function fakeConnection() {
  const observers = new Set<Observer>();
  const state = { opened: 0, closed: 0, ended: 0, name: "real" };
  const connection = {
    activity$: {
      subscribe(observer: Observer) {
        state.opened += 1;
        observers.add(observer);
        return {
          unsubscribe() {
            state.closed += 1;
            observers.delete(observer);
          },
        };
      },
    },
    end() {
      state.ended += 1;
    },
    whoAmI() {
      return this === connection ? state.name : "lost";
    },
  };
  const emit = (value: string) => observers.forEach((observer) => observer.next?.(value));
  return { connection, state, emit };
}

describe("steadyConnection", () => {
  it("opens the real connection once, however often the chat window comes and goes", () => {
    const { connection, state } = fakeConnection();
    const steady = steadyConnection(connection);
    expect(state.opened).toBe(0);

    const first = steady.connection.activity$.subscribe({ next: () => {} });
    first.unsubscribe();
    steady.connection.activity$.subscribe({ next: () => {} });

    expect(state.opened).toBe(1);
    expect(state.closed).toBe(0);
  });

  it("delivers messages to whoever is listening now", () => {
    const { connection, emit } = fakeConnection();
    const steady = steadyConnection(connection);
    const early = vi.fn();
    const late = vi.fn();

    steady.connection.activity$.subscribe({ next: early }).unsubscribe();
    steady.connection.activity$.subscribe({ next: late });
    emit("hello");

    expect(early).not.toHaveBeenCalled();
    expect(late).toHaveBeenCalledWith("hello");
  });

  it("accepts a plain function as the listener", () => {
    const { connection, emit } = fakeConnection();
    const steady = steadyConnection(connection);
    const listener = vi.fn();
    // Web Chat's older code paths pass the function itself
    const subscribe = steady.connection.activity$.subscribe as unknown as (next: (value: string) => void) => unknown;
    subscribe(listener);
    emit("hello");
    expect(listener).toHaveBeenCalledWith("hello");
  });

  it("ignores the chat window's own request to end the connection", () => {
    const { connection, state } = fakeConnection();
    const steady = steadyConnection(connection);
    steady.connection.end();
    expect(state.ended).toBe(0);
  });

  it("passes everything else straight through", () => {
    const { connection } = fakeConnection();
    const steady = steadyConnection(connection);
    const { whoAmI } = steady.connection;
    expect(whoAmI()).toBe("real");
  });

  it("closes and ends the real connection when released", () => {
    const { connection, state, emit } = fakeConnection();
    const steady = steadyConnection(connection);
    const listener = vi.fn();
    steady.connection.activity$.subscribe({ next: listener });

    steady.release();
    emit("too late");

    expect(state.closed).toBe(1);
    expect(state.ended).toBe(1);
    expect(listener).not.toHaveBeenCalled();
  });
});
