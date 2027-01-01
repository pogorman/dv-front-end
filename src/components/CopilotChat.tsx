import React, { Suspense, lazy, useState } from "react";
import { makeStyles, tokens, shorthands, Button, Text, Spinner } from "@fluentui/react-components";
import { Dismiss24Regular, ArrowReset24Regular } from "@fluentui/react-icons";

// The rocket button and the chat window's frame. The chat itself (Bot Framework Web Chat)
// is about two thirds of the app's code, so it is only downloaded when the rocket is first used.
const loadChat = () => import("./CopilotChatBody");
const CopilotChatBody = lazy(loadChat);

const useStyles = makeStyles({
  floatingButton: {
    position: "fixed",
    bottom: "24px",
    right: "24px",
    width: "48px",
    height: "48px",
    ...shorthands.borderRadius("0"),
    backgroundColor: "transparent",
    border: "none",
    boxShadow: "none",
    zIndex: 1000,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    ...shorthands.padding("0"),
    overflow: "visible",
    transition: "transform 0.2s ease",
    ":hover": {
      transform: "scale(1.15)",
    },
  },
  headerImg: {
    width: "24px",
    height: "24px",
    objectFit: "contain" as const,
  },
  chatPanel: {
    position: "fixed",
    bottom: "24px",
    right: "24px",
    // Never wider or taller than the screen it is on
    width: "min(400px, calc(100vw - 16px))",
    height: "min(600px, calc(100vh - 32px))",
    ...shorthands.borderRadius("8px"),
    backgroundColor: tokens.colorNeutralBackground1,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    boxShadow: tokens.shadow64,
    zIndex: 1000,
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
    "@media (max-width: 720px)": {
      bottom: "8px",
      right: "8px",
    },
  },
  // Closed, not gone: the conversation is still there when the chat is opened again
  hidden: {
    display: "none",
  },
  chatHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    ...shorthands.padding("12px", "16px"),
    backgroundColor: tokens.colorBrandBackground,
    color: "white",
  },
  headerTitle: {
    display: "flex",
    alignItems: "center",
    ...shorthands.gap("8px"),
  },
  chatBody: {
    flexGrow: 1,
    overflow: "hidden",
  },
  loadingContainer: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    height: "100%",
    flexDirection: "column",
    ...shorthands.gap("12px"),
  },
  failedNote: {
    color: tokens.colorNeutralForeground3,
    textAlign: "center",
    ...shorthands.padding("0", "24px"),
  },
});

interface ChatGuardProps {
  fallback: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Keeps a failure in the chat inside the chat window. Without it, a chat file that can't be
 * fetched (the usual case: My Work was updated while this page was open, and the old file is
 * gone) or an error inside Web Chat would take the whole app down to a blank page.
 */
class ChatGuard extends React.Component<ChatGuardProps, { hasFailed: boolean }> {
  state = { hasFailed: false };

  static getDerivedStateFromError() {
    return { hasFailed: true };
  }

  componentDidCatch(error: unknown) {
    console.error("The chat couldn't be shown:", error);
  }

  render() {
    return this.state.hasFailed ? this.props.fallback : this.props.children;
  }
}

export const CopilotChat: React.FC = () => {
  const styles = useStyles();
  const [isOpen, setIsOpen] = useState(false);
  // Stays true after the first open, so closing the window doesn't end the conversation
  const [hasOpened, setHasOpened] = useState(false);
  // A new number starts a new conversation
  const [conversation, setConversation] = useState(0);

  const open = () => {
    setHasOpened(true);
    setIsOpen(true);
  };

  return (
    <>
      {!isOpen && (
        <button
          className={styles.floatingButton}
          onClick={open}
          // Start the download as soon as the pointer or the keyboard reaches the button
          onMouseEnter={loadChat}
          onFocus={loadChat}
          aria-label="Open chat"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="10 4 44 54" width="48" height="48">
            <path d="M32 8 C28 16 25 26 25 38 L39 38 C39 26 36 16 32 8Z" fill="#4a9eff" />
            <circle cx="32" cy="26" r="4" fill="#174f9d" />
            <path d="M25 34 L17 44 L25 40Z" fill="#4a9eff" opacity="0.85" />
            <path d="M39 34 L47 44 L39 40Z" fill="#4a9eff" opacity="0.85" />
            <rect x="27" y="38" width="10" height="3" rx="1" fill="#a0c4ff" />
            <path d="M28 41 L32 54 L36 41Z" fill="#f59e0b" />
            <path d="M30 41 L32 50 L34 41Z" fill="#f87171" />
          </svg>
        </button>
      )}

      {hasOpened && (
        <div
          className={`${styles.chatPanel} ${isOpen ? "" : styles.hidden}`}
          role="dialog"
          aria-label="Chat with the My Work assistant"
        >
          <div className={styles.chatHeader}>
            <div className={styles.headerTitle}>
              <img src={`${import.meta.env.BASE_URL}images/og_logo_white.png`} alt="" className={styles.headerImg} />
              <Text weight="semibold" style={{ color: "white" }}>
                My Work
              </Text>
            </div>
            <div style={{ display: "flex", gap: "4px" }}>
              <Button
                appearance="subtle"
                icon={<ArrowReset24Regular />}
                onClick={() => setConversation((n) => n + 1)}
                style={{ color: "white" }}
                aria-label="Clear conversation"
                title="Clear conversation"
              />
              <Button
                appearance="subtle"
                icon={<Dismiss24Regular />}
                onClick={() => setIsOpen(false)}
                style={{ color: "white" }}
                aria-label="Close chat"
              />
            </div>
          </div>
          <div className={styles.chatBody}>
            <ChatGuard
              key={conversation}
              fallback={
                <div className={styles.loadingContainer}>
                  <Text weight="semibold">The assistant couldn't be loaded</Text>
                  <Text className={styles.failedNote}>
                    This can happen just after My Work has been updated. Reloading the page fixes it.
                  </Text>
                  <Button appearance="primary" onClick={() => window.location.reload()}>
                    Reload My Work
                  </Button>
                </div>
              }
            >
              <Suspense
                fallback={
                  <div className={styles.loadingContainer}>
                    <Spinner size="medium" />
                    <Text>Loading the assistant...</Text>
                  </div>
                }
              >
                <CopilotChatBody />
              </Suspense>
            </ChatGuard>
          </div>
        </div>
      )}
    </>
  );
};
