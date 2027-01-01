# My Work — Solution Document

**Application Name:** My Work
**Version:** 0.1.0
**Platform:** Web (Single Page Application)
**Hosting:** Azure Static Web Apps, through `og-portal`
**URL:** https://www.ohgeesolutions.com/work/
**Last Updated:** January 2027

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Architecture Overview](#2-architecture-overview)
3. [Technology Stack](#3-technology-stack)
4. [Security Architecture](#4-security-architecture)
5. [Authentication & Authorization](#5-authentication--authorization)
6. [Data Architecture](#6-data-architecture)
7. [Application Components](#7-application-components)
8. [Page Components](#8-page-components)
9. [Copilot Studio Integration](#9-copilot-studio-integration)
10. [Deployment & Infrastructure](#10-deployment--infrastructure)
11. [Configuration Reference](#11-configuration-reference)
12. [User Guide](#12-user-guide)
13. [Development Guide](#13-development-guide)
14. [Appendix](#appendix)

---

## 1. Executive Summary

My Work is an internal business management tool built as a React single-page application (SPA). It provides a unified interface for managing customer accounts, contacts, action items, projects, ideas, impacts, and meeting summaries. All data is stored in and retrieved from Microsoft Dataverse via its Web API.

The application is secured with Azure Active Directory (Azure AD) authentication, themed with Microsoft's Fluent UI design system, and deployed as part of the `og-portal` Azure Static Web App. An embedded AI assistant powered by Microsoft Copilot Studio provides conversational support directly within the app.

### Key Capabilities

- **Customer Relationship Management** — Track accounts, contacts, and their relationships
- **Task & Project Management** — Manage action items with status tracking and project organization
- **Idea Pipeline** — Capture and categorize ideas across technology domains
- **Impact Tracking** — Log and track business impacts
- **Meeting Documentation** — Record and retrieve meeting summaries by account
- **Notes & Attachments** — Attach notes with file uploads to accounts, tasks, ideas, and projects
- **Home** — Opens on the tasks that need attention (overdue, due in the next 7 days, top priority, waiting on others), with the figures and charts on an Insights tab
- **My Board** — Status board for action items: one column per status, and dragging a card changes its status
- **Parking Lot** — Keep up to 5 records of any kind in view, in a bar above the board columns
- **Side Panel Editing** — Every record opens in a panel on the right, and each field saves on its own
- **Search or Create** — One bar (Ctrl+K) to find a record, go to a page, or create a task or an idea
- **Deactivate and Restore** — Records are deactivated, not deleted, and can be brought back in the app
- **AI Assistant** — Conversational Copilot Studio agent embedded in the app via SSO
- **Dark/Light Theme** — User-selectable theme with system preference detection

---

## 2. Architecture Overview

### High-Level Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                         End User (Browser)                         │
│                                                                     │
│  ┌───────────────────────────────────────────────────────────────┐  │
│  │                    My Work React SPA                      │  │
│  │  ┌─────────┐  ┌──────────┐  ┌─────────┐  ┌───────────────┐  │  │
│  │  │  MSAL   │  │ Fluent   │  │  React  │  │   Copilot     │  │  │
│  │  │ React   │  │ UI v9    │  │ Router  │  │   Chat Widget │  │  │
│  │  │         │  │          │  │  v7     │  │   (Web Chat)  │  │  │
│  │  └────┬────┘  └──────────┘  └─────────┘  └───────┬───────┘  │  │
│  │       │                                           │          │  │
│  │  ┌────┴────────────────────────────────┐  ┌──────┴───────┐  │  │
│  │  │  Shared lists (data/listCache.ts)   │  │  Direct Line │  │  │
│  │  │  dataverseService.ts (API Layer)    │  │  Connection  │  │  │
│  │  └────┬────────────────────────────────┘  └──────┬───────┘  │  │
│  └───────┼──────────────────────────────────────────┼───────────┘  │
└──────────┼──────────────────────────────────────────┼──────────────┘
           │ HTTPS + Bearer Token                     │ HTTPS + Token
           │                                          │
┌──────────▼──────────┐  ┌──────────┐  ┌─────────────▼──────────────┐
│  Microsoft Dataverse │  │  Azure   │  │  Microsoft Bot Framework   │
│  Web API (v9.2)      │  │  AD /    │  │  (Direct Line)             │
│                      │  │  Entra   │  │                            │
│  og-dv.crm.dynamics  │  │  ID      │  │  ┌──────────────────────┐  │
│  .com/api/data/v9.2  │  │          │  │  │  Copilot Studio      │  │
│                      │  │          │  │  │  Agent                │  │
│  ┌────────────────┐  │  │          │  │  │                      │  │
│  │ accounts       │  │  │          │  │  └──────────────────────┘  │
│  │ contacts       │  │  │          │  │                            │
│  │ tdvsp_*        │  │  │          │  └────────────────────────────┘
│  │ annotations    │  │  │          │
│  └────────────────┘  │  │          │
└──────────────────────┘  └──────────┘

┌──────────────────────────────────────┐
│  Azure Static Web Apps               │
│  (og-portal)                         │
│  Serves this app from /work/         │
│  Domain: www.ohgeesolutions.com      │
└──────────────────────────────────────┘
```

### Request Flow

1. **User opens app** → The `og-portal` Static Web App serves the built React SPA from `/work/`
2. **Authentication** → MSAL redirects to Azure AD for login; token is cached in `sessionStorage`
3. **Data access** → Each API call acquires a Dataverse-scoped token silently, then calls the Web API with `Bearer` auth. Each list is loaded once and shared by every page that shows it
4. **Copilot chat** → The chat code is downloaded the first time the rocket button is used. A separate SSO token is acquired for the bot scope; a short-lived conversation token comes from the agent's own token endpoint, with no secret; Web Chat communicates with Copilot Studio over Direct Line

---

## 3. Technology Stack

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| **Framework** | React | 19.x | UI rendering and component model |
| **Language** | TypeScript | 5.9.x | Type safety and developer experience |
| **UI Library** | Fluent UI v9 | 9.72.x | Microsoft design system components |
| **Icons** | @fluentui/react-icons | 2.0.x | Fluent icon set |
| **Authentication** | @azure/msal-browser + msal-react | 5.x | Azure AD / Entra ID integration |
| **Routing** | react-router-dom (`HashRouter`) | 7.x | Client-side navigation |
| **Charts** | recharts | 2.15.1 | Bar charts on the Insights tab of Home |
| **AI Chat** | botframework-webchat | 4.18.x | Copilot Studio embedded chat |
| **Build Tool** | Vite (`@vitejs/plugin-react`) | 8.x | Dev server, production build, on-demand loading of the chat |
| **Tests** | Vitest + Testing Library (jsdom) | 5.x | Unit and component tests, run with `npm test` |
| **Hosting** | Azure Static Web Apps (through `og-portal`) | — | Global CDN-backed static hosting |
| **Backend** | Microsoft Dataverse | Web API v9.2 | Data storage and OData REST API |
| **Identity** | Azure AD / Entra ID | — | Enterprise SSO and token management |
| **AI Platform** | Microsoft Copilot Studio | — | Conversational AI agent |

---

## 4. Security Architecture

### Authentication Security

| Control | Implementation |
|---------|---------------|
| **Identity Provider** | Azure AD (Entra ID), tenant `125ec668-dcca-47ba-9487-0304f441b3f1` |
| **Protocol** | OAuth 2.0 / OpenID Connect via MSAL |
| **Token Storage** | `sessionStorage` (cleared when browser tab closes) |
| **Token Lifetime** | Managed by Azure AD; MSAL handles silent refresh |
| **Login Method** | Redirect-based (no popup for primary auth) |
| **Logout** | `instance.logoutRedirect()` clears session and redirects |
| **PII Logging** | Disabled — MSAL logger filters PII before console output |

### Application Security

| Control | Implementation |
|---------|---------------|
| **Transport** | HTTPS enforced (Azure Static Web Apps) |
| **CORS** | Managed by Dataverse (allows registered app origins) |
| **API Auth** | Every Dataverse call includes `Authorization: Bearer <token>` |
| **Token Destination** | The Dataverse token is only ever sent to the Dataverse base URL. `apiRequest` refuses any full URL that is not under it, including a "next page" link that points elsewhere |
| **No Server-Side Code** | SPA-only — no server components. There are no secrets or API keys in the source code or in the build, and the app needs no `.env` file |
| **Input Handling** | React's JSX auto-escapes user content (XSS protection) |
| **Response Headers** | Set in `og-portal`'s `staticwebapp.config.json` (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`) |

### Copilot Agent Security

| Control | Implementation |
|---------|---------------|
| **No Direct Line Secret** | The app holds no Direct Line secret. Until December 2026 one was compiled into the bundle, where anyone could read it; it has been removed |
| **Conversation Token** | `fetchDirectLineToken()` in `src/services/copilotService.ts` GETs a short-lived conversation token from the agent's own token endpoint in Copilot Studio (`copilotConfig.tokenEndpoint` in `src/auth/msalConfig.ts`). The request carries no secret and no sign-in token |
| **What Protects the Agent** | The token endpoint starts a conversation for anyone who has its address. The agent's own sign-in (Entra ID, set in Copilot Studio) is what protects it, so nothing the agent can read or do should be reachable before sign-in |
| **Web Channel Security** | If "Require secured access" is turned on in Copilot Studio, the token endpoint stops working. The chat would then need a server-side token exchange, which this app does not have |
| **Deploy Check** | `scripts/portal-build.ts` stops a build that contains a Direct Line secret exchange (`directline/tokens/generate`) from reaching the portal |
| **SSO Integration** | User's Azure AD token (scoped to `api://3c6a1f01-09c5-49c7-8be7-48c33e177432/mcs-read-scope`) is exchanged with the bot for authenticated context |
| **Token Exchange Flow** | The agent opens every conversation with a sign-in card. The app answers it with the user's SSO token (a `signin/tokenExchange` invoke) and hides the card — no manual login prompt is shown |
| **Conversation Isolation** | Each chat session gets a unique conversation token; user identity is passed from MSAL account info |
| **Upload Restriction** | File upload button is hidden in Web Chat (`hideUploadButton: true`) |

### Azure AD App Registration

| Setting | Value |
|---------|-------|
| **Client ID** | `3c6a1f01-09c5-49c7-8be7-48c33e177432` |
| **Authority** | `https://login.microsoftonline.com/125ec668-dcca-47ba-9487-0304f441b3f1` |
| **Redirect URI** | `window.location.origin + "/work/"` (works in dev and production; both URLs must be registered as SPA redirect URIs) |
| **Exposed API Scope** | `api://3c6a1f01-09c5-49c7-8be7-48c33e177432/mcs-read-scope` (for Copilot SSO) |
| **Bot Redirect URI** | `https://token.botframework.com/.auth/web/redirect` (Web platform) |
| **API Permission** | `https://api.powerplatform.com/.default` |
| **Dataverse Scope** | `https://og-dv.crm.dynamics.com/.default` |

### Secret Management

| Secret | Storage | Notes |
|--------|---------|-------|
| **MSAL Client ID** | Source code (`msalConfig.ts`) | Public client — no client secret needed for SPAs |
| **Direct Line Secret** | Not in the app | Removed in December 2026. Builds published before then carried one, so the agent's Direct Line secrets were regenerated in Copilot Studio on 1 January 2027; the app does not use them |
| **Chat Token Endpoint** | Source code (`copilotConfig.tokenEndpoint` in `msalConfig.ts`) | An address, not a secret. `VITE_COPILOT_TOKEN_ENDPOINT` can override it at build time |
| **Chat Conversation Token** | Memory, for one conversation | Short-lived; fetched from the token endpoint each time a conversation starts |
| **Azure AD Tokens** | `sessionStorage` | Managed by MSAL; auto-refresh; cleared on tab close |
| **Deployment Token** | GitHub Actions secret in `og-portal` | This repo does not need one |

---

## 5. Authentication & Authorization

### Login Flow

```
User opens app
    │
    ▼
┌─────────────────────┐
│ MsalProvider wraps   │
│ entire React tree    │
└─────────┬───────────┘
          │
    ┌─────▼──────┐         ┌────────────────┐
    │Authenticated│─ YES ──▶│TokenProviderSetup│
    │  Template?  │         │ acquires token   │
    └─────┬──────┘         │ sets provider    │
          │                 └────────┬────────┘
          NO                        │
          │                         ▼
    ┌─────▼──────┐         ┌────────────────┐
    │ Login Page │         │ AppShell +      │
    │ "Sign in   │         │ Route Pages     │
    │ with MS"   │         │ (full app)      │
    └────────────┘         └────────────────┘
```

1. `App.tsx` creates a `PublicClientApplication` instance from MSAL config
2. `MsalProvider` wraps the entire component tree
3. `AuthenticatedTemplate` / `UnauthenticatedTemplate` conditionally render:
   - **Unauthenticated** → `LoginPage` with "Sign in with Microsoft" button
   - **Authenticated** → `TokenProviderSetup` → `AppShell` with all routes
4. `TokenProviderSetup` waits for `InteractionStatus.None`, then calls `setTokenProvider()` with a function that:
   - Tries `acquireTokenSilent` first (cached/refreshed token)
   - Falls back to `acquireTokenPopup` if interaction is required
5. Once the token provider is set, all child components can make authenticated Dataverse API calls

### Token Scopes

| Scope | Used For |
|-------|----------|
| `https://og-dv.crm.dynamics.com/.default` | All Dataverse Web API calls |
| `api://3c6a1f01-09c5-49c7-8be7-48c33e177432/mcs-read-scope` | Copilot Studio SSO token exchange |

---

## 6. Data Architecture

### Dataverse Environment

- **Environment URL:** `https://og-dv.crm.dynamics.com`
- **API Endpoint:** `https://og-dv.crm.dynamics.com/api/data/v9.2`
- **Publisher Prefix:** `tdvsp_` (for custom tables)

### Entity Relationship Diagram

```
                    ┌──────────────┐
                    │   accounts   │◄──────────────────────────────┐
                    │              │                                │
                    │  accountid   │◄── parentaccountid (self)     │
                    │  name        │                                │
                    └──────┬───────┘                                │
                           │                                        │
          ┌────────────────┼────────────────┬──────────────────┐   │
          │                │                │                  │   │
          ▼                ▼                ▼                  ▼   │
   ┌─────────────┐  ┌───────────┐  ┌──────────────┐  ┌────────────┴──┐
   │  contacts   │  │tdvsp_hvas │  │tdvsp_action  │  │tdvsp_projects │
   │             │  │           │  │  items       │  │               │
   │ contactid   │  │tdvsp_hvaid│  │tdvsp_action  │  │tdvsp_projectid│
   │ firstname   │  │tdvsp_name │  │  itemid      │  │tdvsp_name     │
   │ lastname    │  │tdvsp_desc │  │tdvsp_name    │  │tdvsp_desc     │
   │ email       │  │tdvsp_date │  │tdvsp_date    │  │               │
   │ phone       │  │           │  │tdvsp_desc    │  └───────┬───────┘
   │ jobtitle    │  └───────────┘  │tdvsp_task    │          │
   └──────┬──────┘                 │  status      │          │
          │                        │tdvsp_priority│          │
   │                        │tdvsp_tasktype│          │
          │                        └──────┬───────┘          │
          │                               │                  │
          │    ┌──────────────┐           │                  │
          │    │tdvsp_impacts │           │                  │
          │    │              │           │                  │
          │    │tdvsp_impactid│           │                  │
          │    │tdvsp_name    │           │                  │
          │    │tdvsp_desc    │           │                  │
          │    │tdvsp_date    │           │                  │
          │    └──────────────┘           │                  │
          │                               │                  │
          │    ┌──────────────────────┐   │                  │
          │    │tdvsp_meeting         │   │                  │
          │    │  summaries           │   │                  │
          │    │                      │   │                  │
          │    │tdvsp_meetingsummaryid│   │                  │
          │    │tdvsp_name            │   │                  │
          │    │tdvsp_date            │   │                  │
          │    │tdvsp_summary         │   │                  │
          │    └──────────────────────┘   │                  │
          │                               │                  │
          ▼                               ▼                  ▼
   ┌──────────────┐               ┌──────────────┐
   │ tdvsp_ideas  │               │ annotations  │ (polymorphic)
   │              │               │              │
   │tdvsp_ideaid  │               │annotationid  │──► accounts
   │tdvsp_name    │               │subject       │──► tdvsp_actionitems
   │tdvsp_desc    │               │notetext      │──► tdvsp_ideas
   │tdvsp_category│               │filename      │──► tdvsp_projects
   │tdvsp_priority│               │documentbody  │
   │ ◄── account  │               │isdocument    │
   │ ◄── contact  │               └──────────────┘
   │ ◄── project  │
   └──────────────┘
```

### Table Reference

| Entity | Dataverse Table | Primary Key | Lookup to Account |
|--------|----------------|-------------|-------------------|
| Accounts | `accounts` | `accountid` | `parentaccountid` (self-referencing) |
| Contacts | `contacts` | `contactid` | `parentcustomerid` |
| Action Items | `tdvsp_actionitems` | `tdvsp_actionitemid` | `tdvsp_Customer` |
| Impacts | `tdvsp_impacts` | `tdvsp_impactid` | `tdvsp_Customer` |
| Ideas | `tdvsp_ideas` | `tdvsp_ideaid` | `tdvsp_Account` (also `tdvsp_Contact` and `tdvsp_Project`) |
| Projects | `tdvsp_projects` | `tdvsp_projectid` | `tdvsp_Account` |
| Meeting Summaries | `tdvsp_meetingsummaries` | `tdvsp_meetingsummaryid` | `tdvsp_Account` (also `tdvsp_Project`) |
| Notes / Attachments | `annotations` | `annotationid` | `objectid` (polymorphic) |

### Choice Fields

**Idea Category** (`tdvsp_category`):

| Value | Label |
|-------|-------|
| 468510000 | Copilot Studio |
| 468510001 | Canvas Apps |
| 468510002 | Model-Driven Apps |
| 468510003 | Power Automate |
| 468510004 | Power Pages |
| 468510005 | Azure |
| 468510006 | AI General |
| 468510007 | App General |
| 468510008 | Other |

**Task Status** (`tdvsp_taskstatus`):

| Value | Label | Short name in the app | Color |
|-------|-------|-----------------------|-------|
| 468510000 | Recognized/Pondering | Pondering | Gray |
| 468510001 | In Progress | In progress | Blue |
| 468510002 | Pending Communication | Pending comm. | Amber |
| 468510003 | On Hold | On hold | Purple |
| 468510004 | Wrapping Up | Wrapping up | Cyan |
| 468510005 | Complete | Complete | Green |

**Priority** (`tdvsp_priority`, on action items and ideas):

| Value | Label | Short name in the app | Color |
|-------|-------|-----------------------|-------|
| 468510000 | Low... but on deck for sure | Low | Gray |
| 468510001 | Eh... Get to it when you can | Eh | Blue |
| 468510002 | Top priority... no kidding! | Top priority | Red |
| 468510003 | High... next in line after top priority... | High | Amber |

The full labels are used in forms. Pills, board columns, and charts use the short names and colors, which are defined once in `src/utils/taskMeta.ts`.

**Task Type** (`tdvsp_tasktype`):

| Value | Label |
|-------|-------|
| 468510000 | Personal |
| 468510001 | Work |
| 468510002 | Learning |

### OData API Patterns

**Reading a list with expanded lookups:**
```
GET /accounts?$select=accountid,name&$expand=parentaccountid($select=accountid,name)&$filter=statecode eq 0&$orderby=name asc
Prefer: odata.maxpagesize=500
```

There is no `$top` on a list. Dataverse answers with up to 500 rows and, when there are more, an `@odata.nextLink` address for the next page. `listRequest` in `dataverseService.ts` follows that link until there are no more pages, so a list holds every record. It stops after 40 pages (20,000 rows) as a guard against a runaway loop, and logs a warning if it does.

**Reading deactivated records (the Deactivated page, and "Show deactivated" on My Board):**
```
GET /tdvsp_actionitems?$filter=statecode eq 1&$select=...&$orderby=...
```

All seven list functions take an optional `statecode` (0 for active, 1 for deactivated; the default is 0).

**Creating records with lookup binding:**
```json
POST /tdvsp_actionitems
{
  "tdvsp_name": "Follow up on proposal",
  "tdvsp_date": "2026-02-16",
  "tdvsp_Customer@odata.bind": "/accounts(guid-here)"
}
```

**Reading lookup values:** Lookup IDs are returned as `_fieldname_value` properties (e.g., `_tdvsp_customer_value`). Navigation properties are accessed via `$expand`.

**Reading one record (the side panel):**
```
GET /tdvsp_actionitems(guid)?$select=...,statecode&$expand=tdvsp_Customer($select=accountid,name)
```

**Saving one field (the side panel):**
```json
PATCH /tdvsp_actionitems(guid)
{
  "tdvsp_priority": 468510003
}
```

**Clearing a lookup:**
```json
PATCH /tdvsp_ideas(guid)
{
  "tdvsp_Project@odata.bind": null
}
```

The table name in a bind path is all lowercase (`/tdvsp_projects(guid)`). Dataverse rejects `/tdvsp_Projects(guid)`.

**Deactivating a record:**
```json
PATCH /tdvsp_actionitems(guid)
{
  "statecode": 1
}
```

**Restoring a deactivated record:**
```json
PATCH /tdvsp_actionitems(guid)
{
  "statecode": 0
}
```

Each record type has an `activateXxx` function beside its `deactivateXxx`. Notes are the exception: they are deleted with `DELETE /annotations(guid)`.

**Date-only columns:** The date on an action item and on an impact is returned as midnight UTC (`2026-04-20T00:00:00Z`). `parseDate()` in `src/utils/formatDate.ts` reads it as the calendar day it names, so US time zones do not show the day before.

---

## 7. Application Components

### 7.1 App Entry Point (`App.tsx`)

The root component establishes the provider hierarchy:

```
MsalProvider                    ← Azure AD context
  └─ ThemeProvider              ← Dark/light mode context
       └─ FluentProvider        ← Fluent UI theme (custom blue brand ramp)
            └─ HashRouter       ← Client-side routing
                 ├─ AuthenticatedTemplate
                 │    └─ TokenProviderSetup   ← Dataverse token gating
                 │         └─ Routes (AppShell + pages)
                 │              └─ NotificationProvider      ← Toasts (inside AppShell)
                 │                   └─ RecordPanelProvider  ← Which record is open (inside AppShell)
                 └─ UnauthenticatedTemplate
                      └─ LoginPage
```

**Key behaviors:**
- A custom blue brand color ramp (`ogBrand`, 16 shades around `#4a9eff`) generates both light and dark Fluent themes
- `TokenProviderSetup` blocks rendering until the token provider function is registered with `dataverseService`
- Token acquisition uses silent refresh with popup fallback

### 7.2 AppShell (`components/AppShell.tsx`)

The application shell provides the persistent layout for all authenticated pages.

**Layout:**
- **Sidebar** (left) — Collapsible (188px expanded / 48px collapsed), with brand logo, sectioned navigation, user info, and sign-out
- **Top Bar** — Page title (dynamic from route, plain text with no icon), the "Search or create" box that opens the command bar, and the dark/light theme switch
- **Main Content** — `<Outlet />` renders the active route's page component. The content area keeps 84px of empty space at the bottom so the last row can scroll clear of the chat button
- **Record Panel** — `RecordPanelProvider` and `RecordPanelHost` let any page open a record in the side panel (see 7.9)
- **Command Bar** — `CommandBar`, opened with Ctrl+K (Cmd+K on a Mac) or from the top bar (see 7.10)
- **Copilot Chat** — Floating button (bottom-right) rendered outside the main content flow
- **Notifications** — `NotificationProvider` wraps the page area so any page can show a toast (top-right; success 3 seconds, error 5 seconds). A toast can carry one action, such as **Undo**; it then stays for 8 seconds and waits while the pointer is on it

**Navigation Sections & Icons** (all labels are lowercase):
1. **overview:** home (Home), my board (Grid)
2. **activity:** tasks (CheckboxChecked), personal (Sparkle), ideas (LightbulbFilament), meetings (PeopleTeam)
3. **core:** accounts (Building), contacts (Person), projects (Briefcase)
4. **capture:** impacts (Flash)
5. **bottom:** deactivated (Archive), about this site (Info)

**Features:**
- Active route is highlighted with brand color background; all other icons are neutral
- Collapsed mode shows icons only with tooltips
- User avatar with initials displayed at bottom of sidebar
- Animated collapse/expand transition (0.2s ease)

**Small screens** (720px wide and under, `NARROW_SCREEN` in `hooks/useMediaQuery.ts`):
- The sidebar starts closed, showing only its icons
- Opening it lays it over the page with a dimmed backdrop, instead of squeezing the page
- It closes when a page is chosen, when the backdrop is tapped, or when Escape is pressed
- Resizing the window across 720px closes or opens it
- The "Search or create" box shrinks to its icon

**Keyboard and screen readers:**
- "Skip to content" is the first Tab stop. It moves focus to the `<main>` element itself, because the router owns the `#` part of the address
- The sidebar's toggle button is named "Open navigation" or "Close navigation"
- The button for the current page has `aria-current="page"`

### 7.3 CopilotChat (`components/CopilotChat.tsx`, `components/CopilotChatBody.tsx`)

Floating chat widget connected to a Microsoft Copilot Studio agent. It is split in two so that the chat code is only downloaded when it is wanted:

- **`CopilotChat.tsx`** — The rocket button and the chat window's frame (header, reset and close buttons). It is part of the first download. It loads `CopilotChatBody` with `React.lazy` the first time the rocket is used, and starts that download early when the pointer or the keyboard focus reaches the rocket
- **`CopilotChatBody.tsx`** — One conversation with the agent. It is the only file that imports `botframework-webchat`

Closing the window hides it and keeps the conversation. The reset button mounts a new `CopilotChatBody`, which starts a new conversation. The window is at most 400 by 600 pixels and is never larger than the screen.

`ChatGuard`, an error boundary in `CopilotChat.tsx`, keeps a failure in the chat inside the chat window. If the chat file can't be downloaded, or Web Chat throws, the window shows "The assistant couldn't be loaded" with a **Reload My Work** button, and the rest of the app carries on.

See [Section 9](#9-copilot-studio-integration) for full details.

### 7.4 NotesTimeline (`components/NotesTimeline.tsx`)

Reusable notes component used by Accounts, Action Items, Ideas, and Projects.

**Props:**
| Prop | Type | Example |
|------|------|---------|
| `entityId` | `string` | The GUID of the parent record |
| `odataBindKey` | `string` | `"objectid_account@odata.bind"` |
| `entitySetPath` | `string` | `"/accounts"` |
| `readOnly` | `boolean` (optional) | `true` for a deactivated record: no box for a new note, and no Delete on a note |

**Features:**
- Lists notes for the entity in reverse-chronological order (max 50)
- Add notes with optional file attachments (stored as base64 in Dataverse `annotations`)
- Download attached files (base64 → Blob → download link)
- Delete notes (permanent, not a deactivation)
- Loading spinner and empty state ("No notes yet")
- A failed load is not an empty state: with nothing to show it renders `LoadFailed` ("The notes couldn't be loaded", Try again); with earlier notes still on screen it keeps them and renders `RefreshFailed` above them
- A failed download raises a "Couldn't download the file" toast, and so does a file that comes back with no content
- With `readOnly`, notes can be read and their files downloaded, but not added or deleted. The four panels that show notes pass `readOnly={inactive}`

### 7.5 ThemeContext (`context/ThemeContext.tsx`)

React context provider for dark/light mode.

**Behavior:**
1. On first visit, checks `localStorage` for saved preference
2. If none, falls back to system preference (`prefers-color-scheme: dark`)
3. Defaults to light mode
4. Persists changes to `localStorage` under key `og-central-theme`
5. Provides `themeMode`, `isDark`, and `toggleTheme()` to consumers

### 7.6 Dataverse Service (`services/dataverseService.ts`)

Centralized API layer — all Dataverse Web API calls route through a single `apiRequest` helper.

**Core functions:**
```typescript
async function apiRequest(endpoint: string, method: string = "GET", body?: unknown, extraHeaders?: Record<string, string>)
async function listRequest<T>(endpoint: string): Promise<T[]>
```

`apiRequest`:
- Gets a bearer token from the registered token provider on every call; calls made at the same time share one token request
- Sets standard OData headers (`OData-MaxVersion: 4.0`, `OData-Version: 4.0`)
- POST/PATCH requests include `Prefer: return=representation` to get the created/updated record back
- Returns parsed JSON for successful responses; `null` for 204 (No Content)
- Throws descriptive errors with status code and response body
- Refuses any full URL that is not under the Dataverse base URL, so the sign-in token is never sent anywhere else

`listRequest`:
- Reads a whole list. It asks for 500 rows at a time (`Prefer: odata.maxpagesize=500`) and follows `@odata.nextLink` until there are no more pages
- Stops after 40 pages (20,000 rows) and logs a warning, as a guard against a runaway loop
- Is what the seven list functions use. None of them sends `$top`

**Exported functions:**

| Category | Functions |
|----------|-----------|
| Accounts | `getAccounts`, `createAccount`, `updateAccount`, `deactivateAccount`, `activateAccount` |
| Contacts | `getCustomers`, `createCustomer`, `updateCustomer`, `deactivateContact`, `activateContact` |
| Action Items | `getActionItems`, `createActionItem`, `updateActionItem`, `deactivateActionItem`, `activateActionItem` |
| Impacts | `getImpacts`, `createImpact`, `updateImpact`, `deactivateImpact`, `activateImpact` |
| Ideas | `getIdeas`, `createIdea`, `updateIdea`, `deactivateIdea`, `activateIdea` |
| Projects | `getProjects`, `createProject`, `updateProject`, `deactivateProject`, `activateProject` |
| Meeting Summaries | `getMeetingSummaries`, `createMeetingSummary`, `updateMeetingSummary`, `deactivateMeetingSummary`, `activateMeetingSummary` |
| Annotations | `getAnnotations`, `createEntityAnnotation`, `deleteAnnotation`, `getAnnotationWithBody` |
| Related Records | `getContactsByAccount`, `getActionItemsByAccount`, `getImpactsByAccount`, `getIdeasByAccount`, `getMeetingSummariesByAccount`, `getIdeasByContact` |
| Single Record | `getAccount`, `getCustomer`, `getActionItem`, `getImpact`, `getIdea`, `getMeetingSummary`, `getProject` |
| Setup | `setTokenProvider` |

All seven list functions (`getAccounts`, `getCustomers`, `getActionItems`, `getImpacts`, `getIdeas`, `getProjects`, `getMeetingSummaries`) take an optional `statecode` (0 for active, 1 for deactivated; the default is 0). The routed pages do not call them directly: they are called through the shared lists (see 7.13).

`deactivateXxx` sets `statecode` to 1 and `activateXxx` sets it back to 0. Both are a PATCH of that one field.

The single-record reads select the same columns as the lists, plus `statecode`, and are what the side panels use to refresh a record. The update functions accept `null` for a lookup's `@odata.bind` value, which clears the lookup.

The chat's conversation token comes from a separate, small service, `services/copilotService.ts` (see [Section 9](#9-copilot-studio-integration)). It does not use `apiRequest` and sends no sign-in token.

The file also exports functions that no routed page uses: the High-Value Activities set (`getActivities`, `createActivity`, `updateActivity`, `deleteActivity`, `getActivitiesByAccount`, `getActivitiesByContact`), `getAccountAnnotations`, `createAnnotation`, `getAnnotationsByIds`, `getActionItemsByContact`, `getImpactsByContact`, and `getProjectsByAccount`.

### 7.7 Utility Functions

**`utils/formatDate.ts`** — Date helpers:
- `parseDate(dateString)` — Reads a date-only value (`YYYY-MM-DD`, or the midnight-UTC form Dataverse returns) as that calendar day in local time
- `formatDate(dateString)` — Formats a date as `M/D/YYYY`, using `parseDate`
- `isOverdue(dateString, status)` — True when the date is before today and the status is not Complete

**`utils/taskMeta.ts`** — The one definition of how status, priority, and task type are named, colored, and ordered:
- `statusShortLabels`, `statusColors`, `taskStatusOrder` — Short names, colors, and workflow order for the six statuses
- `priorityShortLabels`, `priorityColors`, `priorityRank` — Short names and colors for the four priorities, and a rank for sorting most urgent first
- `typeColors`, `taskTypeFilters`, `matchesTypeFilter` — Task types and the Work/Personal/Learning/All filter
- Named values such as `COMPLETE_STATUS`, `DEFAULT_STATUS`, `WAITING_STATUSES`, `TOP_PRIORITY`, `HIGH_PRIORITY`, and `WORK_TYPE`

**`utils/parkingLot.ts`** — Manages "parked" (bookmarked) item references in `localStorage`:
- `ParkedItemRef { id, name, entityType, route }` — Reference to a parked record
- `ParkedEntityType` — Union: `"actionitem" | "idea" | "account" | "contact" | "project" | "impact" | "summary"`
- `getParkedItems()` — Retrieves all parked item references
- `parkItem(ref)` — Adds an item to the parking lot (no duplicates, up to `MAX_PARKED_ITEMS`, which is 5)
- `unparkItem(id)` — Removes an item from the parking lot
- `isItemParked(id)` — Checks if an item is parked
- `reorderParkedItems(fromIndex, toIndex)` — Moves an item within the parking lot
- Storage key: `og-central-parking-lot`

**`utils/steadyConnection.ts`** — `steadyConnection(connection)` gives Web Chat a stand-in for the chat's Direct Line connection, so the connection stays open when Web Chat is removed from the page and added again. It returns `{ connection, release }`. See [Section 9](#9-copilot-studio-integration)

`utils/tileColors.ts` and `components/TileColorPicker.tsx` were deleted in the December 2026 redesign. Tiles no longer have color dots, and the `og-tile-colors` storage key is no longer read.

### 7.8 Type Definitions (`types/index.ts`)

All TypeScript interfaces are centralized in a single file:

| Interface | Represents |
|-----------|-----------|
| `Account` | Account records with optional parent account lookup |
| `Customer` | Contact records with account lookup |
| `ActionItem` | Task records with status, priority, type, date, and account lookup |
| `Impact` | Impact records with account lookup |
| `Idea` | Idea records with category, priority, and account, contact, and project lookups |
| `Project` | Project records with account lookup |
| `MeetingSummary` | Meeting summary records with account and project lookups |
| `Annotation` | Notes with optional file attachment fields |
| `IdeaCategory` | Numeric union type for idea category choices |
| `TaskStatus` | Numeric union type for task status choices |
| `TaskPriority` | Numeric union type for task priority choices |
| `TaskType` | Numeric union type for task type choices (Personal, Work, Learning) |

The record interfaces also carry an optional `statecode`, which the single-record reads fill in.

### 7.9 Record Side Panel (`components/RecordPanel.tsx`, `panels/`, `context/RecordPanelContext.tsx`)

Every record opens in the same place: a Fluent `OverlayDrawer` on the right, over whatever page is showing.

**How a record opens:**
1. Any component calls `openRecord({ type, id })` from `useRecordPanel()`. The type is one of `task`, `idea`, `project`, `meeting`, `impact`, `account`, `contact`
2. `RecordPanelProvider` keeps a stack of open records. `RecordPanelHost` (mounted once in `AppShell`) renders the panel for the record on top
3. Opening a record from inside a panel pushes it on the stack, and the panel shows a **Back** button
4. The panel gets its record from `useRecord(type, id)` (`hooks/useRecord.ts`). If a shared list already holds the record, that copy shows at once, so the panel does not open on a spinner. A single-record read then refreshes it. If that read fails, the copy from the list stays

**Panels** (one file each in `src/panels/`):

| Panel | Fields | Also shows |
|-------|--------|------------|
| `TaskPanel` | Name, Status, Priority, Date, Type, Account, Created (read-only), Description | Notes |
| `IdeaPanel` | Name, Category, Priority, Account, Contact, Project, Description | Notes |
| `ProjectPanel` | Name, Account, Description | Notes |
| `MeetingPanel` | Name, Date, Account, Project, Summary (5000 characters, with a counter) | — |
| `ImpactPanel` | Name, Date, Account, Description | — |
| `AccountPanel` (wide) | Name, Parent account | Contacts, Tasks, Ideas, Impacts, Meetings (each with a count and an Add button), then Notes |
| `ContactPanel` | First name, Last name, Job title, Account, Email, Phone | Related ideas |

**Self-saving fields** (exported from `RecordPanel.tsx`):
- `TextField` and `DateField` save on blur or Enter (a multi-line field saves on blur). Escape puts back what was there
- `SelectField` saves when a value is picked. `clearable` adds a **None** choice that clears a lookup
- `ReadOnlyField`, `FieldRow`, and `PanelSection` lay the form out
- A `required` field (the name; the date on tasks and impacts; the last name on contacts) cannot be emptied
- The panel header shows "Saving…" while saves are in flight and "Saved" after. If a save fails, the field puts the old value back and a toast names the field

**Header actions** (`components/PanelActions.tsx`): `ParkButton` (Park / Unpark) and `DeactivateButton` (asks first, through `ConfirmDeactivateDialog`; the toast that follows has **Undo**), plus Back and Close.

**Deactivated records:** A record with `statecode` 1 opens with every field read-only and no Park or Deactivate button. At the top is `DeactivatedNotice` (`components/DeactivatedNotice.tsx`): a warning that the record can't be changed, with a **Restore** button. Restoring unlocks the fields in place.

**Keeping lists current:** After a create, update, deactivate, or restore, the code calls `notifyDataChanged(topic)`. Topics are the seven record types plus `parking`. The shared lists (7.13) listen and refresh quietly, so a page does not reload its own list after a save. `useDataChanged([topics], fn)` is still there for anything else that needs to react: the parking lot, and the related lists inside the account and contact panels.

### 7.10 Command Bar (`components/CommandBar.tsx`)

One dialog for search, navigation, and quick create. Ctrl+K (Cmd+K on a Mac) toggles it; so does the "Search or create" box in the top bar.

- **Records** — Searches the seven shared lists of active records (7.13). Lists that are already loaded give results at once; on open, each list that is missing or out of date is loaded behind them. The lists are not capped, so every record can be found. Typing filters by name; names that start with the text come first, and at most 8 are shown. Choosing one opens it in the side panel
- **Create** — Typed text becomes `Create task "…"`, `Create personal task "…"`, or `Create idea "…"`. The record is created at once (a task is dated today, with the status Pondering) and opens in the side panel. The list also has New task, New personal task, New learning task, New idea, New meeting, New project, New account, New contact, and New impact, which navigate to the page with `?new=true`
- **Go to** — Eleven pages: the ten in the sidebar's sections, and Deactivated
- **Keys** — Up and Down to move, Enter to choose, Esc to close

### 7.11 Shared Controls

- **`components/Pill.tsx`** — `Pill` (a small label with an optional colored dot and tint), `StatusPill`, `PriorityPill` (only High and Top priority are tinted), and `StatusChoice` / `PriorityChoice`, which are the same pills with a menu for changing the value in place
- **`components/Segmented.tsx`** — A labelled group of options used for the task type filter on Home and My Board
- **`components/ConfirmDeactivateDialog.tsx`** — The "Are you sure?" dialog used by every deactivate action
- **`components/LoadFailed.tsx`** — `LoadFailed` ("The tasks couldn't be loaded", with **Try again**) for a list that could not be loaded at all, and `RefreshFailed` ("The tasks couldn't be refreshed") shown above rows that were loaded earlier
- **`components/DeactivatedNotice.tsx`** — The warning with a **Restore** button at the top of a deactivated record's panel
- **`hooks/useLookups.ts`** — `useAccounts`, `useContacts`, and `useProjects` give the panel dropdowns their lists. They read the same shared lists the pages show, so they are usually loaded already and stay current on their own
- **`hooks/useMediaQuery.ts`** — `useMediaQuery(query)` and `NARROW_SCREEN` (720px wide and under), used by `AppShell` to decide how the sidebar behaves

### 7.12 Browser Storage

Settings that are kept per browser in `localStorage`, not in Dataverse:

| Key | Holds |
|-----|-------|
| `og-central-theme` | Dark or light mode |
| `og-central-parking-lot` | The parked records (up to 5) |
| `og-board-parking-collapsed` | Whether the parking lot bar is closed |
| `og-board-type-filter` | The task type filter on My Board (default Work) |
| `og-home-type-filter` | The task type filter on Home (default All) |
| `og-<page>-view-mode` | List or tile view, one key per record page |

No longer used: `og-tile-colors` and the six `og-dash-*-order` keys.

The shared lists (7.13) are not kept in browser storage. They are held in memory and are loaded again when the page is reloaded.

### 7.13 Shared Lists (`data/listCache.ts`, `data/records.ts`, `hooks/useList.ts`)

There is one copy of each list for the whole app. Before December 2026 every page loaded its own list each time it was opened, behind a spinner, and the command bar loaded all seven again.

**How a page uses a list:** It calls `useList(lists.tasks)` (or `records.task.inactive` for the deactivated ones) and gets `{ items, loading, failed, setItems, reload }`. A routed page has no loader of its own.

| Situation | What happens |
|-----------|--------------|
| First visit to a page | The list loads; the page shows its spinner once. `loading` is true only then |
| Coming back to a page | The rows show at once. If the list is more than 30 seconds old (`FRESH_MS`), it is refreshed behind them |
| Two places ask for the same list at once | One request is made and both get the answer |
| A record is created, changed, deactivated, or restored | `notifyDataChanged(type)` refreshes every list that shows that kind of record and is on screen, and marks the others out of date so they refresh when next shown. An answer that was already on its way when the change happened is thrown away and asked for again |
| A load fails with nothing to show | `failed` is true and the page renders `LoadFailed`: "The tasks couldn't be loaded", with **Try again** |
| A refresh fails with rows already showing | The rows stay, under `RefreshFailed`: "The tasks couldn't be refreshed" |

**`data/records.ts`** describes each of the seven record types once: its names, how to load its list and a single record, and how to activate and deactivate it. Each type gets two lists, `active` and `inactive`. `alsoShows` names the other kinds whose names a list displays (a task shows its account, for example), so the list also refreshes when one of those changes. `lists` is a shortcut to the seven active lists.

**`setItems`** changes the rows on screen ahead of a save. The change-in-place pills and the board's drag-and-drop use it, and put the old rows back if the save fails.

The cache is a small module of its own, not a data-fetching library, and adds no dependency.

### 7.14 Deactivate and Restore (`hooks/useRecordState.ts`)

A record is never deleted (notes are the exception). Deactivating sets `statecode` to 1 and restoring sets it back to 0.

`useRecordState()` returns two functions:
- `announceDeactivated(type, id)` — Shows the "Task deactivated" toast (named for the kind of record) with **Undo**. Every deactivate action calls it after the record is deactivated
- `restore(type, id)` — Calls the record type's `activateXxx`, tells the lists with `notifyDataChanged`, and shows "Task restored". If it fails, a toast says nothing was changed

There are three ways back, plus one on the board:

| Where | How |
|-------|-----|
| The "deactivated" toast | **Undo**, for 8 seconds (longer while the pointer is on it) |
| A deactivated record's side panel | **Restore** on the notice at the top (`DeactivatedNotice`) |
| The Deactivated page (8.11) | **Restore** on the record's row |
| My Board with "Show deactivated" on | **Restore** on the task's card |

---

## 8. Page Components

The seven record pages (8.3 to 8.9) follow consistent patterns:
- **Fluent UI makeStyles** for scoped styles
- **`useList`** for data — a page reads its rows from the shared list for its record type (7.13). It has no loader of its own. The first visit shows a spinner; later visits show the rows at once
- **Search** via text input
- **List and tile views** — a toolbar toggle switches between a sortable DataGrid and a grid of tiles; each page remembers its setting in localStorage (`og-<page>-view-mode`) and starts in list view
- **Open in the side panel** — clicking a record's name (or anywhere on its tile) calls `openRecord`, and the record opens in the side panel described in 7.9. Pages no longer have a view dialog or an edit mode
- **New dialog** — each page keeps a dialog with Save and Cancel for creating a record with all its fields
- **Change in place** — on Tasks, Personal, and Ideas, status and priority pills are menus that change the value without opening the record. The change shows at once and is put back if the save fails
- **Save progress** — `saving` state disables the New and Deactivate buttons with a spinner while a request is running, preventing double-submissions
- **`?new=true` query parameter** to auto-open the New dialog, and **`?view=<id>`** to open a record in the side panel. All seven pages and Personal support both
- **Deactivate** — the archive box button at the end of a list row opens `ConfirmDeactivateDialog`, which names the record and asks before deactivating it. The side panel has the same action. The toast that follows has **Undo** (see 7.14)
- **Stay current** — the shared list refreshes quietly when `notifyDataChanged` reports a change to its kind of record, so the list behind the side panel is up to date
- **Toast notifications** for success and errors
- **Loading spinners** and **empty states** that say how to add the first record
- **Failed loads** — a list that can't be loaded shows `LoadFailed` ("The tasks couldn't be loaded", with **Try again**), not an empty list. If rows from an earlier load are on screen, they stay, under `RefreshFailed`

### 8.1 Home (`pages/Dashboard.tsx`, `pages/Insights.tsx`)

The landing page (`/`), called "home" in the sidebar. It opens on what needs attention next. Everything is computed in the browser from your active action items. The whole page is capped at 1120px wide, so the filter lines up with the lists.

**Layout (top to bottom):**
1. **Date and headline** — Today's date and one sentence, such as "2 overdue, 3 due in the next 7 days."
2. **Tabs** — **Today** and **Insights**. Today also has a **Task type** filter (All, Work, Personal, Learning; default All; remembered in `og-home-type-filter`).

**Today tab:** Up to four lists, each with a count. A task shows once, in the first list it fits. Completed tasks are never shown, and a list with nothing in it is left out.

| List | Shows | Order |
|------|-------|-------|
| **Overdue** | Tasks whose date is before today | Oldest first |
| **Next 7 days** | Tasks dated today through six days ahead | Top priority first, then by date |
| **Top priority** | Top priority tasks not listed above | By date |
| **Waiting on others** | Tasks with the status Pending comm. or On hold, not listed above | By date |

Each row has a **Mark complete** button, the task name (opens the side panel), the account, the date ("Today", "Tomorrow", "Yesterday", a weekday, or the date; red in Overdue), and status and priority pills that change the value in place.

**Messages:** "Add your first task" (or "No work tasks yet" and so on, when a type is filtered) with a **New task** button; "You're clear" with an **Open My board** button when nothing needs attention; "The tasks couldn't be loaded" with **Try again**.

**Insights tab** (`Insights.tsx`): The figures and charts that used to be the whole dashboard. They count all active tasks, whatever the Today filter is set to.
1. **Figures** — Tasks, Complete (percentage and count), In progress, and High or top priority.
2. **Status** — SVG ring of tasks by status, with the total in the center and a legend beside it.
3. **Priority** — Horizontal bar chart: Low, Eh, High, Top priority.
4. **Task type** — Horizontal bar chart for Work, Personal, and Learning.
5. **Tasks by account** — Horizontal bar chart of the 8 accounts with the most tasks. Tasks without an account are grouped as "No account".

**Charts and styling:** The bar charts use Recharts with animation switched off (`isAnimationActive={false}`); with it on, the bars did not draw until the next render. Status and priority keep their own colors; the task type and account bars use the accent color. Cards are plain: a 1px border, no glass, no entrance animation.

**Data:** The shared list of active action items (`useList(lists.tasks)`), which holds every active task. The lists and figures cover all of them. If the list is already loaded, the page shows at once. It refreshes quietly when a task changes anywhere in the app. If a refresh fails, the tasks loaded earlier stay on screen.

### 8.2 My Board (`pages/MyBoard.tsx`)

The status board (`/board`) for day-to-day work. It shows action items only. Projects and ideas have their own pages.

**Layout (top to bottom):**
1. **Toolbar** — A **Task type** filter (Work, Personal, Learning, All; default Work; remembered in `og-board-type-filter`), a **Show deactivated** switch, and a count of the tasks showing.
2. **Parking Lot Bar** — Collapsible bar holding up to 5 parked records of any kind, with an "n of 5" count. Click a name to open that record in the side panel. X removes it. Drag tiles to reorder them. The collapsed state is remembered (`og-board-parking-collapsed`), and the bar opens by itself when you drag a task card over it.
3. **Six columns**, one per status, that fill the remaining height. The grid is `repeat(6, minmax(168px, 1fr))`, so all six fit on a laptop without sideways scrolling. Each header has a color dot, the status name, and a count, and each column scrolls on its own:

| Column | Shows |
|--------|-------|
| **Pondering** | Tasks with the status Recognized/Pondering, and tasks with no status |
| **In progress** | Tasks being worked on |
| **Pending comm.** | Tasks waiting on a reply |
| **On hold** | Tasks that are paused |
| **Wrapping up** | Tasks that are nearly done |
| **Complete** | Finished tasks |

Cards in a column are sorted by priority (Top priority first), then by date.

**Working with cards:**
- **Open** — Click the task name. The task opens in the side panel.
- **Change status** — Drag the card to another column, or use **Move to** in the card's "..." menu. The card moves at once and the change is saved; if the save fails the card goes back and a toast says so.
- **Change priority** — Click the priority pill on the card.
- **Add** — Click **Add task** at the top of a column, type a name, and press Enter. The task gets that column's status, the filtered task type (Work when the filter is All), and today's date.
- **Park** — Choose **Park** in the "..." menu, or drag the card onto the Parking Lot bar. A sixth record is refused with a message.
- **Deactivate** — Choose **Deactivate** in the "..." menu and confirm. This also removes the task from the Parking Lot. The toast that follows has **Undo**.

**Drag-and-drop:** Native HTML5. The card name and the parked tile name are `Link as="span"` (role button; Enter opens the record), not a real `<button>`, because a button inside a draggable card blocks dragging in some browsers.

**Show deactivated:** Switches the board to the shared list of deactivated tasks (`records.task.inactive`). They are read-only: no dragging, no menus, and no Add task. Each card has a **Restore** button that brings the task back.

**No longer on the board:** the Projects and Ideas columns, the quick create bar and its dialogs, drag-to-reorder within a column (and the `og-dash-*-order` keys), tile tooltips, color dots, and the w/p/l/a and A/I toggles.

**Data:** The shared list of action items (active, or deactivated when the switch is on), and parked items from localStorage.

### 8.3 Accounts (`pages/Accounts.tsx`, `panels/AccountPanel.tsx`)

Full CRUD management for customer accounts.

**Main View:** List columns: Account Name (clickable), Parent Account, Deactivate. Tiles show name and parent account.

**Side Panel:** The wide panel. Name and Parent account (which can be cleared, and cannot be the account itself) at the top, then all related records in two stacks:
- **Left:** Contacts, Tasks — each with a count and an "Add" button
- **Right:** Ideas, Impacts, Meetings — each with a count and an "Add" button (tasks and impacts saved without a date get today's date)
- **Below:** Notes Timeline component

Clicking a related record opens it in the panel, with **Back** to return to the account.

**New form** ("New Account"): Name (required), Parent Account (dropdown of existing accounts)

### 8.4 Contacts (`pages/Contacts.tsx`, `panels/ContactPanel.tsx`)

CRUD for contact records linked to accounts.

**Main View:** List columns: Name (clickable), Email, Phone, Job Title, Account, Deactivate. Tiles show the same details.

**Side Panel:** First name, Last name (required), Job title, Account, Email, Phone, then a Related ideas list (each idea opens in the panel)

**New form** ("New Contact"): First Name and Last Name (both required), Email, Phone, Job Title, Account (dropdown)

### 8.5 Action Items / Tasks (`pages/Tasks.tsx`, `panels/TaskPanel.tsx`)

Task management with status tracking.

**Main View:** Toolbar with a Work/Personal/Learning/All filter (defaults to Work). List columns: Date, Name (clickable), Status, Priority, Type, Account, Deactivate. Status and priority are pills with a menu, so they can be changed in the list. Tiles show date, account, priority, and status. A date is red when the task is overdue (before today and not complete).

**Side Panel:** Name, Status, Priority, Date, Type, Account, Created (read-only), Description, then the Notes Timeline

**New form** ("New Task", 70vw dialog): Name (required), Description (textarea), Date (today if left blank), Account (dropdown), Task Status (6-option dropdown), Priority (4-option dropdown), Task Type (Personal/Work/Learning dropdown). `?new=true&type=work` or `&type=learning` pre-selects the type and switches the list filter to match.

**Task Status Workflow:** Recognized/Pondering → In Progress → Pending Communication → On Hold → Wrapping Up → Complete

**Task Priority Options (dropdown order):** Low... but on deck for sure | Eh... Get to it when you can | High... next in line after top priority... | Top priority... no kidding!

### 8.6 Ideas (`pages/Ideas.tsx`, `panels/IdeaPanel.tsx`)

Idea pipeline with technology categorization.

**Main View:** List columns: Name (clickable), Priority, Category, Account, Contact, Deactivate. Priority is a pill with a menu. Tiles show account, contact, priority, and category.

**Side Panel:** Name, Category, Priority, Account, Contact, Project, Description, then the Notes Timeline. Account, contact, and project can each be cleared.

**New form** ("New Idea"): Name (required), Description (textarea), Category (9-option dropdown), Priority (4-option dropdown), Account, Project, and Contact (dropdowns)

### 8.7 Projects (`pages/Projects.tsx`, `panels/ProjectPanel.tsx`)

Project tracking with notes.

**Main View:** List columns: Name (clickable), Description, Account, Deactivate. Tiles show description and account.

**Side Panel:** Name, Account, Description, then the Notes Timeline.

**New form** ("New Project"): Name (required), Description (textarea), Account (dropdown)

### 8.8 Impacts (`pages/Impacts.tsx`, `panels/ImpactPanel.tsx`)

Tracking business impacts.

**Main View:** List columns: Date, Name (clickable), Description, Account, Deactivate. Tiles show date, account, and description.

**Side Panel:** Name, Date (required), Account, Description (no notes timeline)

**New form** ("New Impact"): Name (required), Description (textarea), Date (a blank date means today, as in New Task), Account (dropdown)

### 8.9 Meeting Summaries (`pages/MeetingSummaries.tsx`, `panels/MeetingPanel.tsx`)

Meeting documentation with extended text support.

**Main View:** List columns: Date, Name (clickable), Account, Summary, Deactivate. Tiles show date, account, and summary.

**Side Panel:** Name, Date, Account, Project, and the Summary (5000 characters max with a live counter). No notes timeline.

**New form** ("New Meeting"): Name (required), Date, Account and Project (dropdowns), Summary (textarea, 5000 characters max with a live counter)

**New dialog width:** 700px (wider than standard to accommodate summary text)

### 8.10 Personal (`pages/Personal.tsx`)

Dedicated page for personal action items (task type = Personal).

**Main View:** Search box for filtering by name, and a list/tile view toggle (remembered as `og-personal-view-mode`, defaults to tiles). List columns: Date, Name (clickable), Status, Priority, Account, Deactivate. Tiles show date, account, priority, and status. Status and priority are pills with a menu in both views. Completed items are hidden; setting a task to Complete here removes it from the page and a toast says where to find it.

**Side Panel:** The same task panel as Tasks.

**New form** ("New Personal Task", 70vw dialog): Name (required), Description (textarea), Date (required), Account (dropdown), Status (6-option dropdown), Priority (4-option dropdown). The task type is always Personal. Supports `?new=true` and `?view=<id>`.

### 8.11 Deactivated (`pages/Deactivated.tsx`)

Every deactivated record, whatever its kind, with a way to bring it back (`/deactivated`, "deactivated" at the bottom of the sidebar).

**Main View:** A line of introduction, then one section for each kind of record that has deactivated records, in this order: Tasks, Ideas, Projects, Meetings, Impacts, Accounts, Contacts. Each section has a heading with a count. Each row has the record's name and a **Restore** button. The page is capped at 880px wide. There is no search, no tile view, and no New form.

**Working with rows:**
- **Open** — Click the name. The record opens in the side panel, read-only, with the **Restore** notice at the top (see 7.9)
- **Restore** — Click **Restore** on the row. The record goes back to its active list without being opened, and a toast says "Task restored" (named for the kind of record)

**Messages:** "Nothing is deactivated" when there is nothing to list; "The deactivated records couldn't be loaded" with **Try again** when none of the lists could be loaded. If only one kind fails, its section says so and offers **Try again**, and the others still show.

**Data:** The seven shared `inactive` lists (`records.<type>.inactive`, see 7.13), each read with `statecode eq 1`. They refresh when a record of that kind is deactivated or restored.

### 8.12 About (`pages/About.tsx`)

Static informational page about the application.

**Layout:** Single card (max-width 720px) with rows showing:
- Platform (React SPA on Azure Static Web Apps)
- Backend (Microsoft Dataverse Web API)
- Authentication (Azure AD / MSAL)
- UI Framework (Fluent UI v9)
- Domain (ohgeesolutions.com)

### 8.13 Login (`pages/Login.tsx`)

Displayed to unauthenticated users.

**Layout:** Centered card on a dark background with:
- White checkmark-in-circle icon on a blue square
- "My Work" heading
- "Manage your accounts, activities, and tasks — all in one place." description
- "Sign in with Microsoft" button → triggers `instance.loginRedirect(loginRequest)`

---

## 9. Copilot Studio Integration

### Overview

The app includes a floating AI chat widget (bottom-right corner) connected to a Microsoft Copilot Studio agent. This provides conversational assistance within the app without leaving the current page.

### Architecture

```
┌─────────────────────────────────────────────┐
│ CopilotChat (always loaded)                  │
│ The rocket button and the window's frame     │
│                                               │
│  1. User clicks rocket button                 │
│  2. Download CopilotChatBody and Web Chat     │
│     (first time only)                         │
└──────────────────┬──────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────┐
│ CopilotChatBody (one conversation)           │
│                                               │
│  3. Acquire SSO token (MSAL)                  │
│  4. GET a conversation token from the         │
│     agent's token endpoint (no secret)        │
│  5. Create Direct Line connection             │
│  6. Create Web Chat store (SSO middleware)     │
│  7. Send startConversation event              │
│  8. Render Bot Framework Web Chat             │
└──────────────────┬──────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────┐
│ Copilot Studio token endpoint                │
│  (copilotConfig.tokenEndpoint)                │
│  Hands out a short-lived conversation token   │
│                                               │
│ Bot Framework Direct Line                    │
│  Carries the conversation, using that token   │
└──────────────────┬──────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────┐
│ Microsoft Copilot Studio Agent               │
│                                               │
│  SSO: sign-in card -> signin/tokenExchange    │
│  Greeting: startConversation event trigger    │
│  Avatar: /work/images/og_logo_white.png       │
└─────────────────────────────────────────────┘
```

Closing the window hides it and keeps the conversation. The reset button ends the conversation and starts a new one.

### Configuration

`copilotConfig` in `src/auth/msalConfig.ts` holds the two settings the chat needs:

| Setting | What it is |
|---------|------------|
| `tokenEndpoint` | The agent's "Token Endpoint" from Copilot Studio (Channels). It is an address, not a secret. `VITE_COPILOT_TOKEN_ENDPOINT` overrides it at build time, to point a build at another agent |
| `ssoScope` | `api://3c6a1f01-09c5-49c7-8be7-48c33e177432/mcs-read-scope`, the scope the agent asks for when it signs the user in silently |

There is no Direct Line secret, and no `.env` file is needed.

### Conversation Token

`fetchDirectLineToken()` in `src/services/copilotService.ts` sends a plain GET to `copilotConfig.tokenEndpoint` and reads `token` from the answer. The request carries no secret and no sign-in token. If the endpoint can't be reached or returns no token, the chat window shows the error with a **Retry** button.

### SSO Token Exchange Flow

1. App acquires Azure AD token for scope `api://3c6a1f01-09c5-49c7-8be7-48c33e177432/mcs-read-scope`
2. The agent opens every conversation with a sign-in card, which the Web Chat store middleware (`src/utils/signInExchange.ts`) holds back
3. The middleware answers with a `signin/tokenExchange` invoke activity carrying the user's SSO token
4. The bot validates the token and establishes authenticated context
5. No manual sign-in card or popup is shown to the user. If the agent does not take the token, the card is shown so the user can sign in by hand

### Security Controls

- **No secret in the app** — There is no Direct Line secret in the source or in the build. Until December 2026 one was compiled into the bundle, where anyone could read it. The chat now gets a short-lived conversation token from the agent's own token endpoint
- **The token endpoint is open** — It starts a conversation for anyone who has its address. What protects the agent is its own sign-in (Entra ID, set in Copilot Studio under Settings > Security > Authentication to "Require users to sign in"), so nothing the agent can read or do is reachable before sign-in. Checked on 31 December 2026: a caller that has not signed in gets a sign-in card and no data
- **The agent acts as the user** — Its Dataverse tool uses the signed-in user's credentials, not its maker's, so it can read and change only what that user can. Each user connects once, from a link the agent sends the first time they ask something
- **"Require secured access"** — If this Web channel security setting is turned on in Copilot Studio, the token endpoint stops working. The chat would then need a server-side token exchange, which this app does not have
- **Deploy check** — `scripts/portal-build.ts` stops a build that contains a Direct Line secret exchange (`directline/tokens/generate`) before it is copied to the portal
- **SSO token** is scoped specifically to the bot's custom API scope — it cannot access Dataverse or other resources. It tells the agent who the user is
- **User identity** is passed from the MSAL account (localAccountId + name) to the bot
- **File uploads** are disabled in the Web Chat configuration
- **Conversation persistence** — Closing the chat window hides it; it is not removed from the page. Reopening it shows the same conversation. The conversation ends when the reset button is clicked or the page is reloaded or closed
- **Conversation reset** — A reset button (ArrowReset24Regular icon) in the chat header ends the Direct Line connection and starts a fresh conversation with a new greeting

### Loading on Demand

Bot Framework Web Chat is the largest part of the app's code. `CopilotChatBody.tsx` is the only file that imports it, and `CopilotChat.tsx` loads that file with `React.lazy`, so Vite builds it as a separate file. The browser fetches it when the rocket is first clicked, or a moment earlier, when the pointer or the keyboard focus reaches the rocket.

| | Before | After |
|---|--------|-------|
| Downloaded when the app opens | 5.1 MB (1.29 MB compressed) | 1.6 MB (0.43 MB compressed) |
| Downloaded when the chat is first opened | nothing more | 3.5 MB (0.87 MB compressed) |

While the file downloads, the chat window shows "Loading the assistant...".

**If the chat can't be loaded:** `ChatGuard`, an error boundary in `CopilotChat.tsx`, keeps the failure inside the chat window: "The assistant couldn't be loaded", with a **Reload My Work** button. The usual cause is a new version being published while the page is open, so the chat file the page asks for is no longer there. Without the guard, that failed download would blank the whole app.

### Keeping the Connection Steady

Web Chat stops listening and ends its connection whenever it is removed from the page. In development, React removes and re-adds every new component once (StrictMode). That first removal used to land in the middle of connecting and left the chat stuck on "Taking longer than usual to connect".

`steadyConnection()` in `src/utils/steadyConnection.ts` gives Web Chat a stand-in for the connection. The stand-in opens the real connection once, keeps it open however often Web Chat comes and goes, and ignores Web Chat's request to end it. The effect in `CopilotChatBody` that made the connection ends it, by calling `release()`, when the conversation is over. The chat connects in `npm start` as well as in a production build.

### Theming

The Web Chat adapts to the app's current theme:
- Background, bubble colors, send box colors, and text colors all respond to dark/light mode
- Bot avatar uses the O'G logo (`${import.meta.env.BASE_URL}images/og_logo_white.png`)
- User avatar shows "You" initials
- Font is `Segoe UI` (the rest of the app uses Inter)

### Small Screens

The chat window is at most 400 by 600 pixels and is never wider or taller than the screen. At 720px wide and under it sits 8px from the bottom and right edges of the screen.

---

## 10. Deployment & Infrastructure

### Hosting

My Work is served at https://www.ohgeesolutions.com/work/ by the `og-portal` Azure Static Web App. This repo holds the source; `og-portal` holds a copy of the compiled build in `public/work/` and deploys it.

The old `dv-front-end` Static Web App (`rg-og-dv-spa-etc`) is parked for rollback. Do not deploy to it.

### Build Process

```bash
npm run build    # Type-checks, then creates the production build in ./build/
```

This runs `tsc --noEmit && vite build`, which:
1. Type-checks the app with TypeScript. A type error stops the build
2. Bundles the app with Vite, starting from `index.html` at the top of the repo
3. Puts `/work/` in front of every asset path (`base: "/work/"` in `vite.config.ts`)
4. Builds the chat (`CopilotChatBody` and Web Chat) as a separate file that is fetched on demand
5. Minifies and optimizes for production
6. Copies the files in `public/` as they are
7. Outputs to the `./build/` directory (`build.outDir`). Scripts and styles go in `build/assets/`, with a hash in each file name

Build, dev server, and test settings are all in `vite.config.ts`. Create React App (`react-scripts`) was replaced by Vite in December 2026; `"homepage": "/work"` in `package.json` became `base: "/work/"`, and `process.env.PUBLIC_URL` became `import.meta.env.BASE_URL`.

### Settings the `/work` Path Depends On

| Setting | File | What breaks without it |
|---------|------|------------------------|
| `base: "/work/"` | `vite.config.ts` | Scripts and styles are requested from the portal root and fail to load |
| `HashRouter` | `src/App.tsx` | Refreshing or opening a link to an inner page returns a 404 |
| `import.meta.env.BASE_URL` in image paths | `src/components/CopilotChat.tsx`, `CopilotChatBody.tsx` | Chat images are requested from the portal root and fail to load |
| `window.location.origin + "/work/"` for both redirect URIs | `src/auth/msalConfig.ts` | Sign-in returns to the portal home page and loops |

The deploy script checks the first and the fourth in the finished build.

### Deployment

One command, run from this repo, with `og-portal` checked out beside it on an up-to-date `main`:

```bash
npm run deploy:portal             # stops after the copy, and prints the git commands to publish
npm run deploy:portal -- --push   # also commits and pushes og-portal, which publishes
```

`scripts/deploy-to-portal.ts` does this, in order, and stops at the first thing that goes wrong:

1. Checks that the portal repo is where it expects (`../og-portal`, or the folder named in `PORTAL_REPO`). With `--push`, it also checks that the portal repo is on `main`
2. Runs the tests (`npm test`)
3. Builds (`npm run build`, which type-checks first)
4. Checks the build is fit for `/work` (`findProblems` in `scripts/portal-build.ts`): every file `index.html` asks for is under `/work/`, the sign-in and sign-out addresses both end in `/work/`, and no script exchanges a Direct Line secret
5. Replaces `og-portal/public/work` with the build, leaving out `staticwebapp.config.json` (it would clash with the portal's own) and `bartel/` (the portal gets that page from another repo)
6. With `--push`: commits `public/work` in the portal repo, naming the commit of this repo that was built, and pushes. GitHub Actions in `og-portal` then publishes the site. Without `--push`, it prints the git commands to run

The portal is not touched until steps 1 to 4 have passed. To undo a release, revert that commit in `og-portal` and push.

This replaces the manual build, copy, and check commands that were used before. More detail is in [ARCHITECTURE.md](ARCHITECTURE.md#7-deployment-architecture).

### Environment Variables

| Variable | Purpose | Set At |
|----------|---------|--------|
| `VITE_COPILOT_TOKEN_ENDPOINT` | Optional. Points the chat at another agent's token endpoint. Not a secret | `.env` file (build-time) |
| `PORTAL_REPO` | Optional. Where the portal repo is, if not `../og-portal` | Shell, when running `npm run deploy:portal` |

None is required, and none is a secret. The app needs no `.env` file. `REACT_APP_COPILOT_DIRECT_LINE_SECRET` is gone, along with the Direct Line secret it held.

The dev server port is not a variable any more. It is fixed at 3000 in `vite.config.ts` (`strictPort: true`), because sign-in is only registered for `http://localhost:3000/work/`. If the port is taken, `npm start` stops instead of moving to another port.

### Static Web App Configuration

Azure Static Web Apps automatically handles:
- HTTPS enforcement
- Global CDN distribution
- Custom domain with automatic SSL certificate

Routes and response headers come from `og-portal`'s `staticwebapp.config.json`. The copy in this repo's `public/` folder is not used in production. The app uses `HashRouter`, so `/work` needs no SPA fallback rule.

---

## 11. Configuration Reference

### MSAL Configuration (`src/auth/msalConfig.ts`)

```typescript
{
  auth: {
    clientId: "3c6a1f01-09c5-49c7-8be7-48c33e177432",
    authority: "https://login.microsoftonline.com/125ec668-dcca-47ba-9487-0304f441b3f1",
    redirectUri: window.location.origin + "/work/",
    postLogoutRedirectUri: window.location.origin + "/work/",
  },
  cache: {
    cacheLocation: "sessionStorage",    // Tokens cleared on tab close
  }
}
```

### Dataverse Configuration

```typescript
{
  baseUrl: "https://og-dv.crm.dynamics.com/api/data/v9.2"
}
```

### Login Request Scope

```typescript
{
  scopes: ["https://og-dv.crm.dynamics.com/.default"]
}
```

### Copilot Configuration (`copilotConfig` in `src/auth/msalConfig.ts`)

```typescript
{
  // The agent's "Token Endpoint" from Copilot Studio (Channels). Not a secret.
  tokenEndpoint: import.meta.env.VITE_COPILOT_TOKEN_ENDPOINT || "<the agent's token endpoint>",
  ssoScope: "api://3c6a1f01-09c5-49c7-8be7-48c33e177432/mcs-read-scope",
}
```

### Vite Configuration (`vite.config.ts`)

```typescript
{
  base: "/work/",                               // Every asset path starts with /work/
  plugins: [react()],
  server: { port: 3000, strictPort: true },     // npm start
  preview: { port: 3000, strictPort: true },    // npm run preview
  build: { outDir: "build" },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: false,
  },
}
```

### Fluent UI Theme

Custom blue brand color ramp (`ogBrand`) with 16 shades (from `#0a0c10` to `#f2fbff`, centered on `#4a9eff`) used to generate both light and dark theme variants via `createLightTheme()` / `createDarkTheme()`, with further overrides in `App.tsx`. The app font is Inter.

---

## 12. User Guide

### Getting Started

1. Go to **https://www.ohgeesolutions.com/work/** in your browser
2. Click **"Sign in with Microsoft"** and authenticate with your organizational account
3. You will land on **home**, which lists the tasks that need your attention first

### Navigation

The **sidebar** (left) organizes pages into sections:

| Section | Pages |
|---------|-------|
| **overview** | home, my board |
| **activity** | tasks, personal, ideas, meetings |
| **core** | accounts, contacts, projects |
| **capture** | impacts |
| *(Bottom)* | deactivated, about this site |

- Click the **arrow** at the top of the sidebar to collapse it, and the **menu icon** to open it again
- The current page is highlighted in blue
- The **top bar** shows the page name, the **Search or create** box, and the sun/moon switch
- **On a phone** the sidebar starts closed, showing only its icons. Tap the menu icon to open it over the page. It closes by itself when you choose a page, and also when you tap outside it
- **Keyboard only:** Press **Tab** when a page opens and choose **Skip to content** to go straight past the sidebar

### Home

- **Headline** — Today's date and one sentence about your tasks, such as "2 overdue, 3 due in the next 7 days."
- **Today tab** — Tasks in up to four lists: Overdue, Next 7 days, Top priority, and Waiting on others. A task shows once, in the first list it fits. Use **Task type** to show one type of task.
- **In a row** — Click the check-mark circle to mark the task complete, click the name to open it, or click the status or priority to change it
- **Insights tab** — Figures and charts for all your active tasks: by status, priority, task type, and account

### My Board

- **Columns** — One for each status: Pondering, In progress, Pending comm., On hold, Wrapping up, Complete. The board shows tasks only.
- **Change status** — Drag a card to another column, or click **...** on the card and choose a status under **Move to**
- **Add a task** — Click **Add task** at the top of a column, type a name, and press **Enter**
- **Task type** — Choose Work, Personal, Learning, or All at the top of the board
- **Parking Lot** — Keep up to 5 records in the bar above the columns. Click **Park** in a record's side panel or in a card's **...** menu, or drag a card onto the bar; click **X** to remove one. Click the bar's heading to collapse or expand it.
- **Show deactivated** — Switch it on to look at deactivated tasks. They can't be dragged or changed, but each card has a **Restore** button that brings the task back.
- **Deactivate** — Click **...** on a card, choose **Deactivate**, and confirm. The message that follows has an **Undo** link.

### Working with Records

**Creating a record:**
1. Navigate to the relevant page (e.g., tasks)
2. Click the **"New"** button in the top-right (**New Task**, **New Account**, and so on)
3. Fill in the form fields and click **Save**
4. Alternatively, press **Ctrl+K**, type a name, and choose **Create task** or **Create idea**; or click **Add task** in a column on My Board

**Opening a record:**
- Click the **name** of any record in list view, or its tile in tile view. It opens in a side panel on the right.
- The panel shows all details, plus notes and related records where applicable
- Close it with the **X**, with **Esc**, or by clicking outside it

**Editing a record:**
- There is no Edit or Save button. Change a field in the side panel and it saves by itself: text and dates when you press **Enter** or click elsewhere, dropdowns when you pick a value
- The top of the panel shows **Saving...** and then **Saved**
- Press **Esc** while still in a field to put the old value back
- If a save fails, the old value comes back and a message says which field failed

**Changing status or priority from a list:**
- On tasks, personal, Home, and My Board, click the status or priority and pick a new value. On ideas this works for priority.

**Deactivating a record:**
- Click the **box icon** at the end of a row in list view, or **Deactivate** at the top of the side panel, or **Deactivate** in a card's **...** menu on My Board
- Confirm in the dialog that appears
- Deactivated records are hidden, not deleted

**Bringing a record back:**
- **Straight away** — The message that confirms the deactivation has an **Undo** link. It stays for eight seconds, and longer while your pointer is on it
- **Later** — Open **deactivated** at the bottom of the sidebar. Every deactivated record is listed there by kind. Click **Restore** on its row
- **After a look** — Click the record's name on that page. It opens with a notice saying it is deactivated and can't be changed, and a **Restore** button
- **On My Board** — Switch on **Show deactivated** and click **Restore** on a task card

**If a list won't load:**
- If My Work can't reach your data, the page says so (for example **The tasks couldn't be loaded**) and offers **Try again**. It does not show an empty list
- If the rows were already on the page, they stay, with a note above them that they couldn't be refreshed

**How lists load:**
- A list is loaded once and kept while the app is open. When you come back to a page, its rows show at once and are refreshed quietly behind what you are looking at
- Lists are not capped. Every record is read, however many there are

**Search or create (Ctrl+K):**
- Press **Ctrl+K** (**Cmd+K** on a Mac) or click **Search or create** in the top bar
- Type to find any record by name, to jump to a page, or to create a task or an idea from what you typed
- Move with the **Up** and **Down** keys, choose with **Enter**, close with **Esc**

### Notes & Attachments

Notes are available on **Accounts**, **Action Items**, **Ideas**, and **Projects**.

- Open a record. Its notes are under the **Notes** heading at the bottom of the side panel.
- Type a note and click **Add Note**
- Click **Attach** to add a file (stored as base64 in Dataverse)
- Click an **attached file** to download it
- Click the **X** on a note to delete it permanently
- If the notes can't be loaded, the panel says so and offers **Try again**
- A deactivated record's notes can be read and downloaded, but not added or deleted, until the record is restored

### Theme Toggle

- Use the **sun/moon toggle** in the top bar to switch between light and dark mode
- Your preference is saved and persists across sessions

### Copilot Assistant

- Click the **rocket button** (bottom-right corner) to open the AI chat. The first time you open it in a visit it takes a moment longer, while the chat loads
- The assistant connects via SSO — no additional sign-in needed
- Close the panel and reopen it to continue the same conversation
- Click the **reset button** (circular arrow icon) in the chat header to end the conversation and start a fresh one
- The chat adapts to your current theme (dark/light), and on a phone it fits the screen
- If the chat says **The assistant couldn't be loaded**, click **Reload My Work**. This can happen just after My Work has been updated

---

## 13. Development Guide

### Prerequisites

- **Node.js** (LTS version recommended). `npm run deploy:portal` runs a TypeScript file directly with `node`, so it needs a Node.js version that can do that
- **npm** (comes with Node.js)
- **Azure AD account** with access to the Dataverse environment
- **`og-portal`** checked out beside this repo, only for deploying

### Local Development

```bash
# Install dependencies
npm install

# Start dev server
npm start
# App runs at http://localhost:3000/work/
```

No `.env` file is needed. The app holds no secrets: the chat gets its conversation token from the Copilot Studio agent's own token endpoint.

The port is fixed at 3000, because sign-in is only registered for `http://localhost:3000/work/`. If something else is using the port, `npm start` stops and says so. The chat connects in `npm start` as well as in a production build.

### Project Structure

```
src/
├── auth/               # MSAL config (client ID, authority, scopes)
├── components/         # Shared components
│   ├── AppShell.tsx    # Layout shell (sidebar + top bar + main content)
│   ├── CommandBar.tsx  # Ctrl+K search-and-create dialog
│   ├── ConfirmDeactivateDialog.tsx # "Are you sure?" dialog for deactivating
│   ├── CopilotChat.tsx # The rocket button and the chat window's frame; loads the chat on first use
│   ├── CopilotChatBody.tsx # One conversation with the agent; the only file that imports Web Chat
│   ├── DeactivatedNotice.tsx # Warning with a Restore button on a deactivated record's panel
│   ├── LoadFailed.tsx  # "Couldn't be loaded" with Try again, and "couldn't be refreshed"
│   ├── NotesTimeline.tsx # Reusable notes with attachments
│   ├── PanelActions.tsx # Park and Deactivate buttons for the side panel
│   ├── Pill.tsx        # Status and priority pills, with and without a menu
│   ├── RecordPanel.tsx # The side panel and its self-saving fields
│   └── Segmented.tsx   # Labelled filter control
├── context/            # React context providers
│   ├── NotificationContext.tsx # Toast notifications
│   ├── RecordPanelContext.tsx # Open-record stack and data-changed notices
│   └── ThemeContext.tsx # Dark/light mode state and persistence
├── data/               # The shared lists
│   ├── listCache.ts    # One copy of each list: loaded once, shown at once, refreshed quietly
│   └── records.ts      # One entry per record type: names, how to load, activate, and deactivate it, and its lists
├── hooks/              # Shared hooks
│   ├── useList.ts      # A page's view of one shared list: items, loading, failed, setItems, reload
│   ├── useLookups.ts   # Account, contact, and project lists for dropdowns (the shared lists)
│   ├── useMediaQuery.ts # useMediaQuery and NARROW_SCREEN (720px and under)
│   ├── useRecord.ts    # The record for a side panel: from the list at once, then refreshed
│   └── useRecordState.ts # restore, and the "deactivated" toast with Undo
├── pages/              # Route-level page components (Dashboard for Home, Insights, My Board, one per entity, Deactivated, About)
├── panels/             # One side panel per record type, plus RecordPanelHost
├── services/           # API layer
│   ├── copilotService.ts # Gets the chat's conversation token from the agent's token endpoint
│   └── dataverseService.ts # All Dataverse Web API calls
├── test/               # Test helpers
│   ├── matchMedia.ts   # mockScreen and resizeScreen (jsdom has no matchMedia)
│   ├── render.tsx      # renderInApp: theme, router, toasts, and the panel provider
│   └── setup.ts        # Runs before every test file
├── types/              # TypeScript interfaces and type definitions
│   └── index.ts        # All entity interfaces + choice field types
├── utils/              # Utility functions
│   ├── formatDate.ts   # Date parsing, formatting, and the overdue check
│   ├── parkingLot.ts   # Parking lot (bookmarks) localStorage management
│   ├── steadyConnection.ts # Keeps the chat's connection open across Web Chat remounts
│   └── taskMeta.ts     # Status, priority, and type names, colors, and order
├── App.tsx             # Root component (providers + routing)
└── index.tsx           # React DOM entry point
index.html              # The page Vite builds from (it moved here from public/)
vite.config.ts          # Build, dev server, and test settings: base "/work/", port 3000, output to build/
scripts/
├── deploy-to-portal.ts # npm run deploy:portal: test, build, check, copy into the portal repo
└── portal-build.ts     # The checks a build must pass before it is copied, and what is left out of the copy
```

Test files sit beside the code they test, as `*.test.ts` or `*.test.tsx`. `scripts/` also holds the Python scripts that generate the PDFs in `docs/pdf/`.

### Coding Conventions

- **Functional components** with hooks. The one class component is `ChatGuard`, the chat's error boundary, because React error boundaries have to be classes
- **Fluent UI v9** for all UI elements (DataGrid, Dialog, OverlayDrawer, Dropdown, Card, etc.)
- **TypeScript interfaces** centralized in `src/types/index.ts`
- **All Dataverse calls** go through `dataverseService.ts` via the shared `apiRequest` helper. Lists use `listRequest`, which reads every page of results. Do not add `$top` to a list
- **No secrets in the app** — Anything compiled into the build can be read by anyone who can open the app. Do not bring back `process.env.*` or `%PUBLIC_URL%`; use `import.meta.env.BASE_URL` in front of image paths
- **Dataverse lookups** use `@odata.bind` syntax for writes, `$expand` for reads
- **Minimal abstractions** — straightforward code preferred over complex patterns
- **makeStyles** for component-scoped styles (Griffel CSS-in-JS)
- **Side Panel Pattern** — A page never renders its own view or edit dialog. It calls `openRecord({ type, id })`, and the panel for that record type (in `src/panels/`) gets the record from `useRecord(type, id)` and renders self-saving fields. Each field's `onSave` PATCHes only that field, updates the panel's copy, and calls `notifyDataChanged`. No page keeps a view mode and an edit mode.
- **Shared List Pattern** — A page never loads its own list. It calls `useList(lists.tasks)` (or `records.task.inactive` for the deactivated ones) and gets `{ items, loading, failed, setItems, reload }`. Do not add `useEffect` loaders or `useState` copies of a list to a page.
- **Failed Load Pattern** — A failed load never looks like an empty list. With nothing to show (`failed && items.length === 0`), render `<LoadFailed what="tasks" onRetry={reload} />`. With earlier rows still on screen (`failed && items.length > 0`), keep them and render `<RefreshFailed what="tasks" onRetry={reload} />` above them.
- **Data Changed Pattern** — After any create, update, deactivate, or restore, call `notifyDataChanged(topic)`. The shared lists listen and refresh, so a page does not call a reload after saving.
- **One definition for task names and colors** — Status, priority, and type names, colors, and order come from `src/utils/taskMeta.ts`. Pages do not define their own.
- **Dates** — Read task and impact dates with `parseDate()` or `formatDate()`, never `new Date(value)`. Use `isOverdue(date, status)` for the overdue check.
- **Save Progress Pattern** — The New dialogs and the deactivate handlers use `saving` state: `setSaving(true)` at start, `setSaving(false)` in `finally`. Buttons show `disabled={saving}` with `<Spinner size="tiny" /> Saving...` to prevent double-submissions. Side panel fields report through the panel header instead.
- **Deactivate Pattern** — All entity pages use deactivation (`statecode: 1`) instead of hard deletion. The active lists filter by `statecode eq 0`; the inactive lists, used by the Deactivated page and by My Board with "Show deactivated" on, filter by `statecode eq 1`. Annotations (notes) still use actual deletion. After deactivating, call `announceDeactivated(type, id)` from `useRecordState()` instead of a plain toast: it shows the toast with **Undo**.
- **Restore Pattern** — A deactivated record is brought back with `activateXxx`, always through `restore(type, id)` from `useRecordState()`, which also tells the lists and shows the "restored" toast.
- **Load on demand inside a guard** — The chat is loaded with `React.lazy` inside `ChatGuard`. Keep anything else that is loaded on demand inside a guard like it, so a failed download does not blank the app.
- **One accent color** — No per-page colors, colored borders, glass effects, tinted tiles, or entrance animations. No text is smaller than 12px.

### Adding a New Entity Page

1. Define the TypeScript interface in `src/types/index.ts`
2. Add CRUD functions in `src/services/dataverseService.ts`: a list read that takes `statecode` and uses `listRequest`, a read for one record by id, and `activateXxx` beside `deactivateXxx`
3. Add the record type to `RecordType` in `src/context/RecordPanelContext.tsx`, and describe it in `src/data/records.ts` (`RecordTypeMap`, `records`, `recordTypes`, and `lists`). That gives it its shared lists and Restore. Then add a section for it to `src/pages/Deactivated.tsx`, which lists the kinds one by one
4. Create the page component in `src/pages/` (list, tiles, search, and the New dialog). Get the rows with `useList(lists.<name>)`, and show `LoadFailed` / `RefreshFailed` when a load fails
5. Create the side panel in `src/panels/`, using `useRecord(type, id)` and `DeactivatedNotice`, and add it to the `panels` map in `src/panels/RecordPanelHost.tsx`
6. Add the route in `App.tsx`
7. Add the nav item in `AppShell.tsx`
8. Update the `pageTitles` record in `AppShell.tsx`
9. Add the record type to `src/components/CommandBar.tsx` so it can be found and created with Ctrl+K

### Commands Reference

```bash
npm start              # Dev server (localhost:3000/work/, hot reload). The port is fixed at 3000
npm run build          # Type-check, then production build (output: ./build/)
npm run preview        # Serve the production build at localhost:3000/work/
npm test               # Run the tests once
npm run test:watch     # Run the tests again on every change
npm run typecheck      # Type-check the app and the scripts
npm run deploy:portal  # Test, build, check, and copy the build into the portal repo (add "-- --push" to publish)
```

### Tests

Tests run on Vitest with Testing Library, in jsdom. `npm test` runs them once: 614 tests in 28 files as of 1 January 2027.

- **Covered:** the data layer (`dataverseService`, `listCache`, `copilotService`), the hooks (`useList`, `useRecord`, `useRecordState`), the shell (`AppShell`), the chat launcher (`CopilotChat`), the Deactivated page, the helpers in `utils/`, and the deploy checks (`scripts/portal-build.ts`)
- **Added on 1 January 2027:** the eight list pages (`pages/listPages.test.tsx` runs the same sixteen checks against each, with `Tasks.test.tsx` and `Personal.test.tsx` for what only those pages do), the board (`MyBoard.test.tsx`), the side panel and its self-saving fields (`RecordPanel.test.tsx`), notes (`NotesTimeline.test.tsx`), the New Impact form (`Impacts.test.tsx`), the seven record panels and the Add forms in the account panel (`panels/panels.test.tsx`), and the command bar (`CommandBar.test.tsx`)
- **Not covered yet:** Home and its Insights tab, the sign-in page, and the conversation itself (`CopilotChatBody`, which the tests replace with a stand-in)
- **Not checked against live data:** reading past the first page of 500 rows. The environment holds too few records, so paging is covered by tests only

Conventions:
- Write the test first and watch it fail
- Render components with `renderInApp()` from `src/test/render.tsx`. It supplies the theme, the router, toasts, and the panel provider
- Call `resetLists()` from `listCache.ts` before a test that touches the shared lists
- Call `mockScreen(isNarrow)` from `src/test/matchMedia.ts` before rendering anything that asks about screen width. jsdom has no `matchMedia`
- Mock `./CopilotChatBody` instead of loading Web Chat in a test
- A test written for code that already exists passes the first time. Break the line it guards and see it fail before trusting it
- Give `document.defaultView` a `ResizeObserver` stand-in before rendering a deactivated record's panel. Its warning is a Fluent `MessageBar`, which needs one
- On the board, find a card's name or a parked tile's name by the role `button`, not `link`
- A date box has no `textbox` role, so `getAllByRole("textbox")` leaves the date fields out. Select `input, textarea` when every field has to be checked
- Do not let a test depend on whether a dialog or drawer is `aria-hidden`. In the test DOM, one that opens straight after another (a dialog over the side panel, a panel reopened after Back, a form reopened after Cancel) can be left marked `aria-hidden`: the test clicks faster than Fluent's deferred focus handling, and which of the two is hidden depends on how busy the machine is. It was not seen in a browser (checked 1 January 2027, with the Deactivate question over the panel, and with a New dialog left open by a failed save: the dialog on top was not hidden). `panels.test.tsx` therefore sets `configure({ defaultHidden: true })` and finds a dialog or drawer with `findModal(name)`, by its label or title. Elsewhere, check that a dialog has closed by its title text (`queryByText`) or with `queryByRole("dialog", { hidden: true })` and no name: `queryByRole("dialog", { name })` finds nothing for a hidden dialog whether it has closed or not

---

## Appendix

### A. Dependencies

| Package | Purpose |
|---------|---------|
| `@azure/msal-browser` | MSAL.js browser library for Azure AD auth |
| `@azure/msal-react` | React bindings for MSAL |
| `@fluentui/react-components` | Fluent UI v9 component library |
| `@fluentui/react-icons` | Fluent UI icon set |
| `botframework-webchat` | Bot Framework Web Chat for Copilot integration |
| `react` | UI framework |
| `react-dom` | React DOM renderer |
| `react-router-dom` | Client-side routing |
| `recharts` | Bar charts on the Insights tab of Home |
| `typescript` | TypeScript compiler |
| `vite` | Build tool and dev server |
| `@vitejs/plugin-react` | React support for Vite |
| `vitest` | Test runner |
| `jsdom` | The simulated browser the tests run in |
| `@testing-library/react`, `@testing-library/dom`, `@testing-library/jest-dom`, `@testing-library/user-event` | Rendering components and checking them in tests |
| `@types/node`, `@types/react`, `@types/react-dom`, `@types/react-router-dom` | Type definitions |

`react-scripts` (Create React App) was removed in December 2026.

### B. Browser Support

**Production:** Vite's default build target, `baseline-widely-available`. `build.target` is not set in `vite.config.ts`, and the `browserslist` entry that Create React App read is no longer in `package.json`
**Development:** A current browser. The dev server has no browser list of its own

### C. Known Limitations

- **Token in session storage** — Tokens are cleared when the browser tab is closed; users must re-authenticate in new tabs
- **Very large lists are read in full** — Every record of a kind is loaded into the browser, 500 at a time. That is quick for hundreds or a few thousand records; tens of thousands would need server-side search and paging. Reading past the first 500 rows is covered by tests but has not been checked against live data
- **File attachments** — Stored as base64 in Dataverse `annotations`; large files increase record size
- **The chat's token endpoint is open** — It starts a conversation for anyone who has its address, so the agent relies on its own sign-in, set in Copilot Studio, to protect what it can read and do. If "Require secured access" is turned on there, the chat stops working until a server-side token exchange is added
- **No offline support** — The app requires an active internet connection for all operations
- **Single tenant** — The app is configured for a single Azure AD tenant; multi-tenant access would require configuration changes
- **Browser-only settings** — The parking lot, view modes, and task type filters are kept in `localStorage`, so they do not follow the user to another browser
- **No undo history** — A field in the side panel saves as soon as you leave it; Esc only undoes what is still being typed
- **Small screens** — The pages fit a phone, but the six board columns and the wide list views scroll sideways there
- **Parked records are not checked** — A parked record that is later deleted in Dataverse keeps its tile until it is removed with the X
- **Note text is shown as stored** — `NotesTimeline` renders the HTML held in the note without sanitizing it

### D. Glossary

| Term | Definition |
|------|-----------|
| **MSAL** | Microsoft Authentication Library — handles OAuth 2.0 / OIDC flows |
| **Dataverse** | Microsoft's low-code data platform (formerly Common Data Service) |
| **OData** | Open Data Protocol — RESTful API standard used by Dataverse |
| **Direct Line** | Bot Framework channel for embedding bots in custom apps |
| **Token Endpoint** | An address in Copilot Studio that hands out a short-lived token for one conversation with an agent |
| **SSO** | Single Sign-On — user authenticates once and is recognized across services |
| **SPA** | Single Page Application — client-side rendered web app |
| **Fluent UI** | Microsoft's design system and component library |
| **Azure Static Web Apps** | Azure hosting service for static sites with global CDN |
| **Copilot Studio** | Microsoft's platform for building conversational AI agents |
| **Vite** | The build tool and dev server for this app |
| **Vitest** | The test runner for this app |
