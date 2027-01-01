// Signing the user in to the agent without showing them anything.
//
// When the agent needs to know who the user is, it sends a sign-in card. The card says
// it will also accept a token the user already has (a "token exchange"). The chat answers
// with the user's Entra token, and the card is never shown. If that fails, the card is
// shown after all, so the user can still sign in by hand.

const OAUTH_CARD = "application/vnd.microsoft.card.oauth";

export interface TokenExchangeRequest {
  /** Which exchange this is; the agent expects it back */
  id: string;
  /** The agent's sign-in connection */
  connectionName: string;
}

export interface TokenExchangeAnswer {
  type: "invoke";
  name: "signin/tokenExchange";
  value: TokenExchangeRequest & { token: string };
}

interface IncomingActivity {
  from?: { role?: string };
  attachments?: {
    contentType?: string;
    content?: { connectionName?: string; tokenExchangeResource?: { id?: string } };
  }[];
}

/** The silent sign-in the agent is asking for, if this activity is its sign-in card. */
export function findTokenExchange(activity: IncomingActivity | undefined): TokenExchangeRequest | null {
  if (activity?.from?.role !== "bot") return null;
  const card = activity.attachments?.find((attachment) => attachment.contentType === OAUTH_CARD);
  const id = card?.content?.tokenExchangeResource?.id;
  const connectionName = card?.content?.connectionName;
  if (!id || !connectionName) return null;
  return { id, connectionName };
}

/**
 * Answers the agent's sign-in card with the user's token.
 * Resolves true when the agent took it, false when the card should be shown instead.
 *
 * `post` sends an activity and resolves with its id. Direct Line answers "retry"
 * when the agent could not handle it.
 */
export async function answerSignIn(
  request: TokenExchangeRequest,
  getToken: () => Promise<string | null>,
  post: (answer: TokenExchangeAnswer) => Promise<string>
): Promise<boolean> {
  const token = await getToken();
  if (!token) return false;
  try {
    const id = await post({ type: "invoke", name: "signin/tokenExchange", value: { ...request, token } });
    return id !== "retry";
  } catch {
    return false;
  }
}
