// Telling the agent what day it is for the user.
//
// The agent only knows the UTC date. On an evening in the US that is already tomorrow, so it
// would date a new task tomorrow and call a task due today overdue. The chat puts the user's
// own date on every message it sends, and the agent's instructions tell it to use that date
// as "today" (agent/instructions.md, "What day it is").

const POST_ACTIVITY = "DIRECT_LINE/POST_ACTIVITY";

interface PostActivityAction {
  type: string;
  payload?: { activity?: { channelData?: Record<string, unknown> } };
}

/** The day on the user's own calendar, as YYYY-MM-DD. */
export function localDate(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * A Web Chat action with the user's date added, if it is a message on its way to the agent.
 * Anything else comes back unchanged.
 */
export function stampLocalDate(action: unknown, date: string): unknown {
  const outgoing = action as PostActivityAction | undefined;
  const activity = outgoing?.payload?.activity;
  if (outgoing?.type !== POST_ACTIVITY || !activity) return action;
  return {
    ...outgoing,
    payload: {
      ...outgoing.payload,
      activity: { ...activity, channelData: { ...activity.channelData, localDate: date } },
    },
  };
}
