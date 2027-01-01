// Web Chat assumes it owns its connection: whenever the chat window unmounts it stops
// listening and ends the connection. In development React unmounts and remounts every new
// component once (StrictMode), and that first stop lands mid-connect, which abandons the
// "start conversation" call and leaves the connection stuck at "connecting".
//
// steadyConnection() gives Web Chat a stand-in for the connection. The stand-in opens the
// real one once, keeps it open however often Web Chat comes and goes, and ignores Web Chat's
// request to end it. Whoever made the connection ends it, by calling release().

type Listener<T> = {
  next?: (value: T) => void;
  error?: (error: unknown) => void;
  complete?: () => void;
};

interface Subscription {
  unsubscribe: () => void;
}

interface Stream {
  subscribe: (...args: never[]) => Subscription;
}

interface Endable {
  activity$: Stream;
  end: () => void;
}

export interface SteadyConnection<C> {
  /** Hand this to Web Chat in place of the real connection */
  connection: C;
  /** Stop listening and end the real connection */
  release: () => void;
}

export function steadyConnection<C extends Endable>(real: C): SteadyConnection<C> {
  const listeners = new Set<Listener<unknown>>();
  let upstream: Subscription | null = null;
  let isOpen = false;

  const open = () => {
    if (isOpen) return;
    isOpen = true;
    const subscribe = real.activity$.subscribe.bind(real.activity$) as unknown as (listener: Listener<unknown>) => Subscription;
    upstream = subscribe({
      next: (value) => listeners.forEach((listener) => listener.next?.(value)),
      error: (error) => listeners.forEach((listener) => listener.error?.(error)),
      complete: () => listeners.forEach((listener) => listener.complete?.()),
    });
  };

  const activity$ = {
    subscribe: (listenerOrNext: Listener<unknown> | ((value: unknown) => void)): Subscription => {
      const listener: Listener<unknown> = typeof listenerOrNext === "function" ? { next: listenerOrNext } : listenerOrNext;
      // Listen first, then open, so nothing that arrives straight away is missed
      listeners.add(listener);
      open();
      return { unsubscribe: () => void listeners.delete(listener) };
    },
  };

  const connection = new Proxy(real, {
    get(target, property) {
      if (property === "end") return () => {};
      if (property === "activity$") return activity$;
      const value = Reflect.get(target, property, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });

  const release = () => {
    listeners.clear();
    upstream?.unsubscribe();
    upstream = null;
    real.end();
  };

  return { connection, release };
}
