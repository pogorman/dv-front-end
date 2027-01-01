import { Configuration, LogLevel } from "@azure/msal-browser";

export const msalConfig: Configuration = {
  auth: {
    clientId: "3c6a1f01-09c5-49c7-8be7-48c33e177432",
    authority:
      "https://login.microsoftonline.com/125ec668-dcca-47ba-9487-0304f441b3f1",
    redirectUri: window.location.origin + "/work/",
    postLogoutRedirectUri: window.location.origin + "/work/",
  },
  cache: {
    cacheLocation: "sessionStorage",
  },
  system: {
    loggerOptions: {
      loggerCallback: (level, message, containsPii) => {
        if (containsPii) return;
        switch (level) {
          case LogLevel.Error:
            console.error(message);
            break;
          case LogLevel.Warning:
            console.warn(message);
            break;
          default:
            break;
        }
      },
    },
  },
};

export const loginRequest = {
  scopes: ["https://og-dv.crm.dynamics.com/.default"],
};

export const dataverseConfig = {
  baseUrl: "https://og-dv.crm.dynamics.com/api/data/v9.2",
};

// The Copilot Studio agent behind the chat.
export const copilotConfig = {
  // Copilot Studio > the agent > Channels > "Token Endpoint". It hands out a short-lived
  // conversation token and needs no secret. Set VITE_COPILOT_TOKEN_ENDPOINT to point at another agent.
  tokenEndpoint:
    import.meta.env.VITE_COPILOT_TOKEN_ENDPOINT ||
    "https://0582014c9a6de35b87055168c385f4.13.environment.api.powerplatform.com/powervirtualagents/botsbyschema/auto_agent_s82bp/directline/token?api-version=2022-03-01-preview",
  // The scope the agent asks for when it signs the user in silently
  ssoScope: "api://3c6a1f01-09c5-49c7-8be7-48c33e177432/mcs-read-scope",
};
