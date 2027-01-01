import React, { createContext, useContext, useCallback } from "react";
import {
  Link,
  Toaster,
  useToastController,
  useId,
  Toast,
  ToastTitle,
  ToastBody,
  ToastIntent,
  ToastTrigger,
} from "@fluentui/react-components";

/** A link in the message, e.g. Undo */
export interface NotificationAction {
  label: string;
  onClick: () => void;
}

interface NotificationContextValue {
  notify: (title: string, body?: string, intent?: ToastIntent, action?: NotificationAction) => void;
}

const NotificationContext = createContext<NotificationContextValue>({
  notify: () => {},
});

export const useNotification = () => useContext(NotificationContext);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const toasterId = useId("app-toaster");
  const { dispatchToast } = useToastController(toasterId);

  const notify = useCallback(
    (title: string, body?: string, intent: ToastIntent = "success", action?: NotificationAction) => {
      dispatchToast(
        <Toast>
          <ToastTitle
            action={
              action && (
                <ToastTrigger>
                  <Link onClick={action.onClick}>{action.label}</Link>
                </ToastTrigger>
              )
            }
          >
            {title}
          </ToastTitle>
          {body && <ToastBody>{body}</ToastBody>}
        </Toast>,
        // A message with something to click stays up longer, and waits while the pointer is on it
        { intent, timeout: action ? 8000 : intent === "error" ? 5000 : 3000, pauseOnHover: !!action }
      );
    },
    [dispatchToast]
  );

  return (
    <NotificationContext.Provider value={{ notify }}>
      {children}
      <Toaster toasterId={toasterId} position="top-end" />
    </NotificationContext.Provider>
  );
};
