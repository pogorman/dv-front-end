import React, { useEffect, useMemo, useState } from "react";
import { makeStyles, tokens, shorthands, Button, Text, Spinner } from "@fluentui/react-components";
import ReactWebChat, { createDirectLine, createStore } from "botframework-webchat";
import { useMsal } from "@azure/msal-react";
import { copilotConfig } from "../auth/msalConfig";
import { useTheme } from "../context/ThemeContext";
import { fetchDirectLineToken } from "../services/copilotService";
import { steadyConnection } from "../utils/steadyConnection";
import { answerSignIn, findTokenExchange, TokenExchangeAnswer } from "../utils/signInExchange";
import { localDate, stampLocalDate } from "../utils/localDateStamp";

// One conversation with the Copilot Studio agent. This file pulls in Bot Framework Web Chat,
// so CopilotChat.tsx loads it only when the chat is first opened. Mounting it again (a new
// key from "Clear conversation") starts a new conversation.

type DirectLine = ReturnType<typeof createDirectLine>;
type ChatStore = ReturnType<typeof createStore>;

interface Connection {
  /** What Web Chat is given: a stand-in that it can't close (see steadyConnection) */
  directLine: DirectLine;
  store: ChatStore;
}

// Direct Line's "connected" status
const ONLINE = 2;

const useStyles = makeStyles({
  centered: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    height: "100%",
    flexDirection: "column",
    ...shorthands.gap("12px"),
  },
  errorText: {
    color: tokens.colorPaletteRedForeground1,
    textAlign: "center",
    ...shorthands.padding("0", "16px"),
  },
});

const CopilotChatBody: React.FC = () => {
  const styles = useStyles();
  const { isDark } = useTheme();
  const { instance, accounts } = useMsal();
  const [connection, setConnection] = useState<Connection | null>(null);
  const [error, setError] = useState<string | null>(null);
  // A new number tries the connection again
  const [attempt, setAttempt] = useState(0);

  const account = accounts[0];
  const userId = account?.localAccountId || "user";
  const userName = account?.name || "User";

  useEffect(() => {
    let isCurrent = true;
    // Ends the connection; set once there is one
    let release: (() => void) | null = null;
    let ssoToken: string | null = null;

    // The user's Entra token, which the agent uses to sign them in without a prompt
    const acquireSsoToken = async (): Promise<string | null> => {
      if (!account) return null;
      try {
        const response = await instance.acquireTokenSilent({ scopes: [copilotConfig.ssoScope], account });
        ssoToken = response.accessToken;
      } catch {
        try {
          const response = await instance.acquireTokenPopup({ scopes: [copilotConfig.ssoScope] });
          ssoToken = response.accessToken;
        } catch (err) {
          console.warn("Could not get a sign-in token for the assistant:", err);
          ssoToken = null;
        }
      }
      return ssoToken;
    };

    const connect = async () => {
      setConnection(null);
      setError(null);
      try {
        await acquireSsoToken();
        const token = await fetchDirectLineToken();
        if (!isCurrent) return;

        const dl = createDirectLine({ token });
        const steady = steadyConnection(dl);
        release = steady.release;
        const from = { id: userId, name: userName };

        // When the agent sends its sign-in card, answer with the user's Entra token and keep the card
        // off the screen. If the agent doesn't take the token, the card is shown after all.
        const store = createStore({}, () => (next: (action: unknown) => unknown) => (action: unknown) => {
          const incoming = action as { type: string; payload?: { activity?: Parameters<typeof findTokenExchange>[0] } };
          const exchange =
            incoming.type === "DIRECT_LINE/INCOMING_ACTIVITY" ? findTokenExchange(incoming.payload?.activity) : null;
          // Everything else passes through. A message to the agent takes the user's date with it
          if (!exchange) return next(stampLocalDate(action, localDate()));

          const getToken = async () => ssoToken ?? (await acquireSsoToken());
          const post = (answer: TokenExchangeAnswer) =>
            new Promise<string>((resolve, reject) => {
              // Direct Line's own types don't list "invoke", which is what the agent expects here
              dl.postActivity({ ...answer, from } as unknown as Parameters<typeof dl.postActivity>[0]).subscribe({
                next: resolve,
                error: reject,
              });
            });
          answerSignIn(exchange, getToken, post).then((isSignedIn) => {
            if (!isSignedIn) next(action);
          });
          return undefined;
        });

        // Once connected, ask the agent for its greeting
        const status = dl.connectionStatus$.subscribe({
          next: (value: number) => {
            if (value !== ONLINE) return;
            dl.postActivity({ type: "event", name: "startConversation", from } as Parameters<typeof dl.postActivity>[0]).subscribe({
              error: (err: Error) => console.warn("Could not start the conversation:", err),
            });
            status.unsubscribe();
          },
        });

        setConnection({ directLine: steady.connection, store });
      } catch (err) {
        console.error("Failed to start the chat:", err);
        if (isCurrent) setError(err instanceof Error ? err.message : "Couldn't connect to the assistant");
      }
    };

    connect();
    return () => {
      isCurrent = false;
      release?.();
    };
    // A new attempt is the only thing that should reconnect; the user can't change mid-conversation
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const styleOptions = useMemo(
    () => ({
      backgroundColor: isDark ? "#1f1f1f" : "#ffffff",
      primaryFont: "'Segoe UI', sans-serif",
      bubbleBackground: isDark ? "#2d2d2d" : "#f0f0f0",
      bubbleTextColor: isDark ? "#ffffff" : "#242424",
      bubbleFromUserBackground: tokens.colorBrandBackground,
      bubbleFromUserTextColor: "#ffffff",
      bubbleBorderRadius: 8,
      sendBoxBackground: isDark ? "#2d2d2d" : "#ffffff",
      sendBoxTextColor: isDark ? "#ffffff" : "#242424",
      sendBoxButtonColor: tokens.colorBrandBackground,
      sendBoxButtonColorOnHover: tokens.colorBrandBackgroundHover,
      sendBoxBorderTop: `1px solid ${isDark ? "#404040" : "#e0e0e0"}`,
      botAvatarImage: `${import.meta.env.BASE_URL}images/og_logo_white.png`,
      userAvatarInitials: "You",
      hideUploadButton: true,
    }),
    [isDark]
  );

  if (error) {
    return (
      <div className={styles.centered}>
        <Text className={styles.errorText}>{error}</Text>
        <Button appearance="primary" onClick={() => setAttempt((n) => n + 1)}>
          Retry
        </Button>
      </div>
    );
  }

  if (!connection) {
    return (
      <div className={styles.centered}>
        <Spinner size="medium" />
        <Text>Connecting to assistant...</Text>
      </div>
    );
  }

  return (
    <ReactWebChat
      directLine={connection.directLine}
      store={connection.store}
      // No userID here: the conversation token already carries one, and Web Chat uses that
      username={userName}
      styleOptions={styleOptions}
      locale="en-US"
    />
  );
};

export default CopilotChatBody;
