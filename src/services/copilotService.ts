import { copilotConfig } from "../auth/msalConfig";

/**
 * A short-lived Direct Line token for one conversation with the agent.
 *
 * It comes from the agent's own token endpoint in Copilot Studio, which needs no
 * secret, so there is nothing secret in this app to leak. What the agent will do
 * for a caller is decided by the agent's sign-in, not by this token.
 */
export async function fetchDirectLineToken(): Promise<string> {
  const response = await fetch(copilotConfig.tokenEndpoint);
  if (!response.ok) {
    throw new Error(`The assistant couldn't be reached (${response.status})`);
  }
  const body: { token?: string } = await response.json();
  if (!body.token) {
    throw new Error("The assistant didn't return a token");
  }
  return body.token;
}
