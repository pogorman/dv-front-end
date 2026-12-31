# My Work — Solution Document

**Application Name:** My Work
**Version:** 0.1.0
**Platform:** Web (Single Page Application)
**Hosting:** Azure Static Web Apps, through `og-portal`
**URL:** https://www.ohgeesolutions.com/work/
**Last Updated:** December 2026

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
│  │  │       dataverseService.ts           │  │  Direct Line │  │  │
│  │  │       (API Layer)                   │  │  Connection  │  │  │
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
3. **Data access** → Each API call acquires a Dataverse-scoped token silently, then calls the Web API with `Bearer` auth
4. **Copilot chat** → A separate SSO token is acquired for the bot scope; the Direct Line secret is exchanged for a conversation token; Web Chat communicates with Copilot Studio

---

## 3. Technology Stack

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| **Framework** | React | 19.x | UI rendering and component model |
| **Language** | TypeScript | 4.9.x | Type safety and developer experience |
| **UI Library** | Fluent UI v9 | 9.72.x | Microsoft design system components |
| **Icons** | @fluentui/react-icons | 2.0.x | Fluent icon set |
| **Authentication** | @azure/msal-browser + msal-react | 5.x | Azure AD / Entra ID integration |
| **Routing** | react-router-dom (`HashRouter`) | 7.x | Client-side navigation |
| **Charts** | recharts | 2.15.1 | Bar charts on the Insights tab of Home |
| **AI Chat** | botframework-webchat | 4.18.x | Copilot Studio embedded chat |
| **Build Tool** | react-scripts (CRA) | 5.0.1 | Build, dev server, test runner |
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
| **No Server-Side Code** | SPA-only — no server components, API keys stay in env vars at build time |
| **Input Handling** | React's JSX auto-escapes user content (XSS protection) |
| **Response Headers** | Set in `og-portal`'s `staticwebapp.config.json` (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`) |

### Copilot Agent Security

| Control | Implementation |
|---------|---------------|
| **Direct Line Secret** | Stored in `.env` as `REACT_APP_COPILOT_DIRECT_LINE_SECRET`; baked into build at compile time (not exposed as a runtime API key) |
| **Token Exchange** | The Direct Line secret is exchanged server-side-equivalent for a scoped conversation token before any chat begins — the secret itself is never sent to the bot |
| **SSO Integration** | User's Azure AD token (scoped to `api://3c6a1f01-09c5-49c7-8be7-48c33e177432/mcs-read-scope`) is exchanged with the bot for authenticated context |
| **Token Exchange Flow** | When the bot sends a `signin/tokenExchange` invoke, the app responds with the user's SSO token — no manual login prompt is shown |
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
| **Direct Line Secret** | `.env` file → compiled into JS bundle | Exchanged for short-lived token before use; `.env` excluded from git, but the compiled bundle is committed to the private `og-portal` repo |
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

**Reading data with expanded lookups:**
```
GET /accounts?$select=accountid,name&$expand=parentaccountid($select=accountid,name)&$orderby=name asc&$top=100
```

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
- **Notifications** — `NotificationProvider` wraps the page area so any page can show a toast (top-right; success 3 seconds, error 5 seconds)

**Navigation Sections & Icons** (all labels are lowercase):
1. **overview:** home (Home), my board (Grid)
2. **activity:** tasks (CheckboxChecked), personal (Sparkle), ideas (LightbulbFilament), meetings (PeopleTeam)
3. **core:** accounts (Building), contacts (Person), projects (Briefcase)
4. **capture:** impacts (Flash)
5. **about this site** (bottom, Info)

**Features:**
- Active route is highlighted with brand color background; all other icons are neutral
- Collapsed mode shows icons only with tooltips
- User avatar with initials displayed at bottom of sidebar
- Animated collapse/expand transition (0.2s ease)

### 7.3 CopilotChat (`components/CopilotChat.tsx`)

Floating chat widget connected to a Microsoft Copilot Studio agent. See [Section 9](#9-copilot-studio-integration) for full details.

### 7.4 NotesTimeline (`components/NotesTimeline.tsx`)

Reusable notes component used by Accounts, Action Items, Ideas, and Projects.

**Props:**
| Prop | Type | Example |
|------|------|---------|
| `entityId` | `string` | The GUID of the parent record |
| `odataBindKey` | `string` | `"objectid_account@odata.bind"` |
| `entitySetPath` | `string` | `"/accounts"` |

**Features:**
- Lists notes for the entity in reverse-chronological order (max 50)
- Add notes with optional file attachments (stored as base64 in Dataverse `annotations`)
- Download attached files (base64 → Blob → download link)
- Delete notes (permanent, not a deactivation)
- Loading spinner and empty state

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

**Core function:**
```typescript
async function apiRequest(endpoint: string, method: string = "GET", body?: unknown)
```

- Gets a bearer token from the registered token provider on every call; calls made at the same time share one token request
- Sets standard OData headers (`OData-MaxVersion: 4.0`, `OData-Version: 4.0`)
- POST/PATCH requests include `Prefer: return=representation` to get the created/updated record back
- Returns parsed JSON for successful responses; `null` for 204 (No Content)
- Throws descriptive errors with status code and response body

**Exported functions:**

| Category | Functions |
|----------|-----------|
| Accounts | `getAccounts`, `createAccount`, `updateAccount`, `deactivateAccount` |
| Contacts | `getCustomers`, `createCustomer`, `updateCustomer`, `deactivateContact` |
| Action Items | `getActionItems`, `createActionItem`, `updateActionItem`, `deactivateActionItem` |
| Impacts | `getImpacts`, `createImpact`, `updateImpact`, `deactivateImpact` |
| Ideas | `getIdeas`, `createIdea`, `updateIdea`, `deactivateIdea` |
| Projects | `getProjects`, `createProject`, `updateProject`, `deactivateProject` |
| Meeting Summaries | `getMeetingSummaries`, `createMeetingSummary`, `updateMeetingSummary`, `deactivateMeetingSummary` |
| Annotations | `getAnnotations`, `createEntityAnnotation`, `deleteAnnotation`, `getAnnotationWithBody` |
| Related Records | `getContactsByAccount`, `getActionItemsByAccount`, `getImpactsByAccount`, `getIdeasByAccount`, `getMeetingSummariesByAccount`, `getIdeasByContact` |
| Single Record | `getAccount`, `getCustomer`, `getActionItem`, `getImpact`, `getIdea`, `getMeetingSummary`, `getProject` |
| Setup | `setTokenProvider` |

`getActionItems`, `getIdeas`, and `getProjects` take an optional `statecode` (0 for active, 1 for inactive). My Board passes 1 to `getActionItems` when "Show deactivated" is on; nothing else passes it.

The single-record reads select the same columns as the lists, plus `statecode`, and are what the side panels load. The update functions accept `null` for a lookup's `@odata.bind` value, which clears the lookup.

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

**Header actions** (`components/PanelActions.tsx`): `ParkButton` (Park / Unpark) and `DeactivateButton` (asks first, through `ConfirmDeactivateDialog`), plus Back and Close.

**Deactivated records:** A record with `statecode` 1 opens with every field read-only, a warning, and no Park or Deactivate button.

**Keeping lists current:** After a create, update, or deactivate, the code calls `notifyDataChanged(topic)`. Pages, panels, and the lookup hooks subscribe with `useDataChanged([topics], reload)` and reload quietly. Topics are the seven record types plus `parking`.

### 7.10 Command Bar (`components/CommandBar.tsx`)

One dialog for search, navigation, and quick create. Ctrl+K (Cmd+K on a Mac) toggles it; so does the "Search or create" box in the top bar.

- **Records** — On open, loads the seven record lists (each capped at 100). Typing filters them by name; names that start with the text come first, and at most 8 are shown. Choosing one opens it in the side panel
- **Create** — Typed text becomes `Create task "…"`, `Create personal task "…"`, or `Create idea "…"`. The record is created at once (a task is dated today, with the status Pondering) and opens in the side panel. The list also has New task, New personal task, New learning task, New idea, New meeting, New project, New account, New contact, and New impact, which navigate to the page with `?new=true`
- **Go to** — The ten pages
- **Keys** — Up and Down to move, Enter to choose, Esc to close

### 7.11 Shared Controls

- **`components/Pill.tsx`** — `Pill` (a small label with an optional colored dot and tint), `StatusPill`, `PriorityPill` (only High and Top priority are tinted), and `StatusChoice` / `PriorityChoice`, which are the same pills with a menu for changing the value in place
- **`components/Segmented.tsx`** — A labelled group of options used for the task type filter on Home and My Board
- **`components/ConfirmDeactivateDialog.tsx`** — The "Are you sure?" dialog used by every deactivate action
- **`hooks/useLookups.ts`** — `useAccounts`, `useContacts`, and `useProjects` load the lists for the panel dropdowns and reload them when a record of that kind changes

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

---

## 8. Page Components

The seven record pages (8.3 to 8.9) follow consistent patterns:
- **Fluent UI makeStyles** for scoped styles
- **useState/useEffect** for data loading
- **Search** via text input
- **List and tile views** — a toolbar toggle switches between a sortable DataGrid and a grid of tiles; each page remembers its setting in localStorage (`og-<page>-view-mode`) and starts in list view
- **Open in the side panel** — clicking a record's name (or anywhere on its tile) calls `openRecord`, and the record opens in the side panel described in 7.9. Pages no longer have a view dialog or an edit mode
- **New dialog** — each page keeps a dialog with Save and Cancel for creating a record with all its fields
- **Change in place** — on Tasks, Personal, and Ideas, status and priority pills are menus that change the value without opening the record. The change shows at once and is put back if the save fails
- **Save progress** — `saving` state disables the New and Deactivate buttons with a spinner while a request is running, preventing double-submissions
- **`?new=true` query parameter** to auto-open the New dialog, and **`?view=<id>`** to open a record in the side panel. All seven pages and Personal support both
- **Deactivate** — the archive box button at the end of a list row opens `ConfirmDeactivateDialog`, which names the record and asks before deactivating it. The side panel has the same action
- **Stay current** — each page reloads quietly when `notifyDataChanged` reports a change to its kind of record, so the list behind the side panel is up to date
- **Toast notifications** for success and errors
- **Loading spinners** and **empty states** that say how to add the first record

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

**Data loaded on mount:** Active action items only, up to the 100-record query limit. The lists and figures cover those records. The page reloads quietly when a task changes anywhere in the app.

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
- **Deactivate** — Choose **Deactivate** in the "..." menu and confirm. This also removes the task from the Parking Lot.

**Drag-and-drop:** Native HTML5. The card name and the parked tile name are `Link as="span"` (role button; Enter opens the record), not a real `<button>`, because a button inside a draggable card blocks dragging in some browsers.

**Show deactivated:** Reloads the board with deactivated tasks. They are read-only: no dragging, no menus, and no Add task.

**No longer on the board:** the Projects and Ideas columns, the quick create bar and its dialogs, drag-to-reorder within a column (and the `og-dash-*-order` keys), tile tooltips, color dots, and the w/p/l/a and A/I toggles.

**Data loaded on mount:** Action items from Dataverse (active, or deactivated when the switch is on), and parked items from localStorage.

### 8.3 Accounts (`pages/Accounts.tsx`, `panels/AccountPanel.tsx`)

Full CRUD management for customer accounts.

**Main View:** List columns: Account Name (clickable), Parent Account, Deactivate. Tiles show name and parent account.

**Side Panel:** The wide panel. Name and Parent account (which can be cleared, and cannot be the account itself) at the top, then all related records in two stacks:
- **Left:** Contacts, Tasks — each with a count and an "Add" button
- **Right:** Ideas, Impacts, Meetings — each with a count and an "Add" button (tasks and impacts saved without a date get today's date)
- **Below:** Notes Timeline component

Clicking a related record opens it in the panel, with **Back** to return to the account.

**New form** ("Add Account"): Name (required), Parent Account (dropdown of existing accounts)

### 8.4 Contacts (`pages/Contacts.tsx`, `panels/ContactPanel.tsx`)

CRUD for contact records linked to accounts.

**Main View:** List columns: Name (clickable), Email, Phone, Job Title, Account, Deactivate. Tiles show the same details.

**Side Panel:** First name, Last name (required), Job title, Account, Email, Phone, then a Related ideas list (each idea opens in the panel)

**New form** ("Add Contact"): First Name and Last Name (both required), Email, Phone, Job Title, Account (dropdown)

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

**New form** ("New Impact"): Name (required), Description (textarea), Date (required), Account (dropdown)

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

### 8.11 About (`pages/About.tsx`)

Static informational page about the application.

**Layout:** Single card (max-width 720px) with rows showing:
- Platform (React SPA on Azure Static Web Apps)
- Backend (Microsoft Dataverse Web API)
- Authentication (Azure AD / MSAL)
- UI Framework (Fluent UI v9)
- Domain (ohgeesolutions.com)

### 8.12 Login (`pages/Login.tsx`)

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
│ CopilotChat Component                        │
│                                               │
│  1. User clicks rocket button                 │
│  2. Acquire SSO token (MSAL)                  │
│  3. Exchange DL secret → conversation token   │
│  4. Create Direct Line connection             │
│  5. Create Web Chat store (SSO middleware)     │
│  6. Send startConversation event              │
│  7. Render Bot Framework Web Chat             │
└──────────────────┬──────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────┐
│ Bot Framework Direct Line                    │
│                                               │
│  Token endpoint:                              │
│  directline.botframework.com/v3/directline/   │
│  tokens/generate                              │
└──────────────────┬──────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────┐
│ Microsoft Copilot Studio Agent               │
│                                               │
│  SSO: signin/tokenExchange invoke activity    │
│  Greeting: startConversation event trigger    │
│  Avatar: /work/images/og_logo_white.png       │
└─────────────────────────────────────────────┘
```

### SSO Token Exchange Flow

1. App acquires Azure AD token for scope `api://3c6a1f01-09c5-49c7-8be7-48c33e177432/mcs-read-scope`
2. When the bot sends a `signin/tokenExchange` invoke activity, the Web Chat store middleware intercepts it
3. The middleware posts a `signin/tokenExchange` event back with the user's SSO token
4. The bot validates the token and establishes authenticated context
5. No manual sign-in card or popup is shown to the user

### Security Controls

- **Direct Line Secret** is compiled into the build (not a runtime secret) and is immediately exchanged for a short-lived conversation token
- **SSO token** is scoped specifically to the bot's custom API scope — it cannot access Dataverse or other resources
- **User identity** is passed from the MSAL account (localAccountId + name) to the bot
- **File uploads** are disabled in the Web Chat configuration
- **Conversation persistence** — The Direct Line connection is maintained while the panel is open; closing and reopening preserves the conversation
- **Conversation reset** — A reset button (ArrowReset24Regular icon) in the chat header tears down the Direct Line connection and starts a fresh conversation with a new greeting

### Theming

The Web Chat adapts to the app's current theme:
- Background, bubble colors, send box colors, and text colors all respond to dark/light mode
- Bot avatar uses the O'G logo (`${process.env.PUBLIC_URL}/images/og_logo_white.png`)
- User avatar shows "You" initials
- Font is `Segoe UI` (the rest of the app uses Inter)

---

## 10. Deployment & Infrastructure

### Hosting

My Work is served at https://www.ohgeesolutions.com/work/ by the `og-portal` Azure Static Web App. This repo holds the source; `og-portal` holds a copy of the compiled build in `public/work/` and deploys it.

The old `dv-front-end` Static Web App (`rg-og-dv-spa-etc`) is parked for rollback. Do not deploy to it.

### Build Process

```bash
npm run build    # Creates optimized production build in ./build/
```

This runs `react-scripts build` which:
1. Compiles TypeScript
2. Bundles all JavaScript with webpack
3. Injects environment variables prefixed with `REACT_APP_`
4. Minifies and optimizes for production
5. Outputs to `./build/` directory

### Deployment

1. Build this repo.
2. Copy the build into `og-portal` at `public/work/`, without `staticwebapp.config.json` or `bartel/`.
3. Push `og-portal` to `main`. GitHub Actions publishes the site.

The exact commands, and the settings the `/work` path depends on, are in [ARCHITECTURE.md](ARCHITECTURE.md#7-deployment-architecture).

### Environment Variables

| Variable | Purpose | Set At |
|----------|---------|--------|
| `REACT_APP_COPILOT_DIRECT_LINE_SECRET` | Direct Line secret for Copilot chat | `.env` file (build-time) |
| `PORT` | Dev server port (defaults to 3000) | `.env` file (dev-time) |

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
| *(Bottom)* | about this site |

- Click the **arrow** at the top of the sidebar to collapse it, and the **menu icon** to open it again
- The current page is highlighted in blue
- The **top bar** shows the page name, the **Search or create** box, and the sun/moon switch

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
- **Show deactivated** — Switch it on to look at deactivated tasks. They can't be changed.
- **Deactivate** — Click **...** on a card, choose **Deactivate**, and confirm

### Working with Records

**Creating a record:**
1. Navigate to the relevant page (e.g., tasks)
2. Click the **"New"** button in the top-right (**Add Account** and **Add Contact** on those pages)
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
- Deactivated records are hidden, not deleted. To see deactivated tasks, switch on **Show deactivated** on My Board.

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

### Theme Toggle

- Use the **sun/moon toggle** in the top bar to switch between light and dark mode
- Your preference is saved and persists across sessions

### Copilot Assistant

- Click the **rocket button** (bottom-right corner) to open the AI chat
- The assistant connects via SSO — no additional sign-in needed
- Close the panel and reopen it to continue the same conversation
- Click the **reset button** (circular arrow icon) in the chat header to clear the conversation and start fresh
- The chat adapts to your current theme (dark/light)

---

## 13. Development Guide

### Prerequisites

- **Node.js** (LTS version recommended)
- **npm** (comes with Node.js)
- **Azure AD account** with access to the Dataverse environment

### Local Development

```bash
# Install dependencies
npm install

# Create .env file with Copilot secret (optional for chat feature)
echo "REACT_APP_COPILOT_DIRECT_LINE_SECRET=your-secret-here" > .env

# Start dev server
npm start
# App runs at http://localhost:3000/work/
```

### Project Structure

```
src/
├── auth/               # MSAL config (client ID, authority, scopes)
├── components/         # Shared components
│   ├── AppShell.tsx    # Layout shell (sidebar + top bar + main content)
│   ├── CommandBar.tsx  # Ctrl+K search-and-create dialog
│   ├── ConfirmDeactivateDialog.tsx # "Are you sure?" dialog for deactivating
│   ├── CopilotChat.tsx # Floating Copilot Studio chat widget
│   ├── NotesTimeline.tsx # Reusable notes with attachments
│   ├── PanelActions.tsx # Park and Deactivate buttons for the side panel
│   ├── Pill.tsx        # Status and priority pills, with and without a menu
│   ├── RecordPanel.tsx # The side panel and its self-saving fields
│   └── Segmented.tsx   # Labelled filter control
├── context/            # React context providers
│   ├── NotificationContext.tsx # Toast notifications
│   ├── RecordPanelContext.tsx # Open-record stack and data-changed notices
│   └── ThemeContext.tsx # Dark/light mode state and persistence
├── hooks/              # Shared hooks
│   └── useLookups.ts   # Account, contact, and project lists for dropdowns
├── pages/              # Route-level page components (Dashboard for Home, Insights, My Board, one per entity, About)
├── panels/             # One side panel per record type, plus RecordPanelHost
├── services/           # API layer
│   └── dataverseService.ts # All Dataverse Web API calls
├── types/              # TypeScript interfaces and type definitions
│   └── index.ts        # All entity interfaces + choice field types
├── utils/              # Utility functions
│   ├── formatDate.ts   # Date parsing, formatting, and the overdue check
│   ├── parkingLot.ts   # Parking lot (bookmarks) localStorage management
│   └── taskMeta.ts     # Status, priority, and type names, colors, and order
├── App.tsx             # Root component (providers + routing)
└── index.tsx           # React DOM entry point
```

### Coding Conventions

- **Functional components** with hooks — no class components
- **Fluent UI v9** for all UI elements (DataGrid, Dialog, OverlayDrawer, Dropdown, Card, etc.)
- **TypeScript interfaces** centralized in `src/types/index.ts`
- **All API calls** go through `dataverseService.ts` via the shared `apiRequest` helper
- **Dataverse lookups** use `@odata.bind` syntax for writes, `$expand` for reads
- **Minimal abstractions** — straightforward code preferred over complex patterns
- **makeStyles** for component-scoped styles (Griffel CSS-in-JS)
- **Side Panel Pattern** — A page never renders its own view or edit dialog. It calls `openRecord({ type, id })`, and the panel for that record type (in `src/panels/`) loads the record and renders self-saving fields. Each field's `onSave` PATCHes only that field, updates the panel's copy, and calls `notifyDataChanged`. No page keeps a view mode and an edit mode.
- **One definition for task names and colors** — Status, priority, and type names, colors, and order come from `src/utils/taskMeta.ts`. Pages do not define their own.
- **Dates** — Read task and impact dates with `parseDate()` or `formatDate()`, never `new Date(value)`. Use `isOverdue(date, status)` for the overdue check.
- **Save Progress Pattern** — The New dialogs and the deactivate handlers use `saving` state: `setSaving(true)` at start, `setSaving(false)` in `finally`. Buttons show `disabled={saving}` with `<Spinner size="tiny" /> Saving...` to prevent double-submissions. Side panel fields report through the panel header instead.
- **Deactivate Pattern** — All entity pages use deactivation (`statecode: 1`) instead of hard deletion. All list queries filter by `statecode eq 0` to show only active records, except My Board with "Show deactivated" on. Annotations (notes) still use actual deletion.
- **One accent color** — No per-page colors, colored borders, glass effects, tinted tiles, or entrance animations. No text is smaller than 12px.

### Adding a New Entity Page

1. Define the TypeScript interface in `src/types/index.ts`
2. Add CRUD functions in `src/services/dataverseService.ts`, including a read for one record by id
3. Create the page component in `src/pages/` (list, tiles, search, and the New dialog)
4. Create the side panel in `src/panels/`, add the record type to `RecordType` in `src/context/RecordPanelContext.tsx`, and add the panel to the `panels` map in `src/panels/RecordPanelHost.tsx`
5. Add the route in `App.tsx`
6. Add the nav item in `AppShell.tsx`
7. Update the `pageTitles` record in `AppShell.tsx`
8. Add the record type to `src/components/CommandBar.tsx` so it can be found and created with Ctrl+K

### Commands Reference

```bash
npm start     # Dev server (localhost:3000/work/, hot reload)
npm run build # Production build (output: ./build/)
npm test      # Run test suite
```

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
| `react-scripts` | Create React App build tooling |
| `recharts` | Bar charts on the Insights tab of Home |
| `typescript` | TypeScript compiler |

### B. Browser Support

**Production:** `>0.2%`, not dead, not Opera Mini
**Development:** Latest Chrome, Firefox, Safari

### C. Known Limitations

- **Token in session storage** — Tokens are cleared when the browser tab is closed; users must re-authenticate in new tabs
- **Dataverse API limits** — Queries are capped at `$top=100`; pagination is not implemented for large datasets
- **File attachments** — Stored as base64 in Dataverse `annotations`; large files increase record size
- **Direct Line secret** — Compiled into the JavaScript bundle at build time; while exchanged for a conversation token before use, the secret is visible in the bundled source
- **No offline support** — The app requires an active internet connection for all operations
- **Single tenant** — The app is configured for a single Azure AD tenant; multi-tenant access would require configuration changes
- **Browser-only settings** — The parking lot, view modes, and task type filters are kept in `localStorage`, so they do not follow the user to another browser
- **No restore in the app** — A deactivated record can only be reactivated in Dataverse
- **No undo history** — A field in the side panel saves as soon as you leave it; Esc only undoes what is still being typed
- **Small screens** — The sidebar does not collapse by itself on a narrow screen; once collapsed, the pages and the side panel fit a phone
- **Parked records are not checked** — A parked record that is later deleted in Dataverse keeps its tile until it is removed with the X
- **Note text is shown as stored** — `NotesTimeline` renders the HTML held in the note without sanitizing it

### D. Glossary

| Term | Definition |
|------|-----------|
| **MSAL** | Microsoft Authentication Library — handles OAuth 2.0 / OIDC flows |
| **Dataverse** | Microsoft's low-code data platform (formerly Common Data Service) |
| **OData** | Open Data Protocol — RESTful API standard used by Dataverse |
| **Direct Line** | Bot Framework channel for embedding bots in custom apps |
| **SSO** | Single Sign-On — user authenticates once and is recognized across services |
| **SPA** | Single Page Application — client-side rendered web app |
| **Fluent UI** | Microsoft's design system and component library |
| **Azure Static Web Apps** | Azure hosting service for static sites with global CDN |
| **Copilot Studio** | Microsoft's platform for building conversational AI agents |
