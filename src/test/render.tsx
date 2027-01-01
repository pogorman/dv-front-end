import React from "react";
import { FluentProvider, webLightTheme } from "@fluentui/react-components";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { NotificationProvider } from "../context/NotificationContext";
import { RecordPanelProvider } from "../context/RecordPanelContext";
import { ThemeProvider } from "../context/ThemeContext";

/** Render with what every page can count on: theme, router, messages and the side panel. */
export function renderInApp(ui: React.ReactElement, route = "/") {
  return render(
    <ThemeProvider>
      <FluentProvider theme={webLightTheme}>
        <MemoryRouter initialEntries={[route]}>
          <NotificationProvider>
            <RecordPanelProvider>{ui}</RecordPanelProvider>
          </NotificationProvider>
        </MemoryRouter>
      </FluentProvider>
    </ThemeProvider>
  );
}
