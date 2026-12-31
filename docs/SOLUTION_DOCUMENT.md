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
- **Insights Dashboard** — KPI cards and charts computed from action items
- **My Board** — Kanban-style board for working on action items, projects, and ideas in one place
- **Parking Lot** — Bookmark up to 5 board items for quick access in a bar above the board columns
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
| **Charts** | recharts | 2.15.1 | Dashboard bar charts |
| **Animation** | framer-motion | 11.18.2 | Card and tile entrance animations |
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

| Value | Label |
|-------|-------|
| 468510000 | Recognized/Pondering |
| 468510001 | In Progress |
| 468510002 | Pending Communication |
| 468510003 | On Hold |
| 468510004 | Wrapping Up |
| 468510005 | Complete |

**Priority** (`tdvsp_priority`, on action items and ideas):

| Value | Label |
|-------|-------|
| 468510000 | Low... but on deck for sure |
| 468510001 | Eh... Get to it when you can |
| 468510002 | Top priority... no kidding! |
| 468510003 | High... next in line after top priority... |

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
- **Top Bar** — Page icon and title (dynamic from route) + dark/light theme toggle
- **Main Content** — `<Outlet />` renders the active route's page component
- **Copilot Chat** — Floating button (bottom-right) rendered outside the main content flow
- **Notifications** — `NotificationProvider` wraps the page area so any page can show a toast (top-right; success 3 seconds, error 5 seconds)

**Navigation Sections & Icons** (all labels are lowercase):
1. **insights:** dashboard (Home), my board (Grid)
2. **activity:** tasks (CheckboxChecked), personal (Sparkle), ideas (LightbulbFilament), meetings (PeopleTeam)
3. **core:** accounts (Building), contacts (Person), projects (Briefcase)
4. **capture:** impacts (Flash)
5. **about this site** (bottom, Info)

**Features:**
- Active route is highlighted with brand color background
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
| Setup | `setTokenProvider` |

`getActionItems`, `getIdeas`, and `getProjects` take an optional `statecode` (0 for active, 1 for inactive), which My Board uses for its active/inactive toggles.

The file also exports functions that no routed page uses: the High-Value Activities set (`getActivities`, `createActivity`, `updateActivity`, `deleteActivity`, `getActivitiesByAccount`, `getActivitiesByContact`), `getAccountAnnotations`, `createAnnotation`, `getAnnotationsByIds`, `getActionItemsByContact`, `getImpactsByContact`, and `getProjectsByAccount`.

### 7.7 Utility Functions

**`utils/formatDate.ts`** — Formats ISO date strings to `M/D/YYYY` format.

**`utils/parkingLot.ts`** — Manages "parked" (bookmarked) item references in `localStorage`:
- `ParkedItemRef { id, name, entityType, route }` — Reference to a parked record
- `ParkedEntityType` — Union: `"actionitem" | "idea" | "account" | "contact" | "project" | "impact" | "summary"`
- `getParkedItems()` — Retrieves all parked item references
- `parkItem(ref)` — Adds an item to the parking lot (no duplicates, up to `MAX_PARKED_ITEMS`, which is 5)
- `unparkItem(id)` — Removes an item from the parking lot
- `isItemParked(id)` — Checks if an item is parked
- `reorderParkedItems(fromIndex, toIndex)` — Moves an item within the parking lot
- Storage key: `og-central-parking-lot`

**`utils/tileColors.ts`** — Maps tile colors to priorities, and stores colors for tiles that have no priority field:

| Color | Priority |
|-------|----------|
| Blue | Low |
| Orange | Eh |
| Red | High |
| Dark red | Top priority |

- `colorToPriority`, `priorityToColor`, `priorityToBackground` — Convert between the two for action items and ideas
- `getTileColor`, `setTileColor`, `clearTileColor`, `getTileBackground` — Read and write visual-only colors for projects and parked items
- Storage key: `og-tile-colors`

The dots themselves come from `components/TileColorPicker.tsx` and appear when you hover over a tile.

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

---

## 8. Page Components

The seven record pages (8.3 to 8.9) follow consistent patterns:
- **Fluent UI makeStyles** for scoped styles
- **useState/useEffect** for data loading
- **Search** via text input
- **List and tile views** — a toolbar toggle switches between a sortable DataGrid and a grid of tiles; each page remembers its setting in localStorage (`og-<page>-view-mode`) and starts in list view
- **Dialog-based CRUD** (New, View/inline Edit, Deactivate)
- **Inline edit** in view dialogs — `isEditing` state toggles fields between read-only and editable; `openView` resets edit state to prevent leaking between records
- **Save progress** — `saving` state disables buttons with spinner during save/update/deactivate, preventing double-submissions
- **`?new=true` query parameter** to auto-open the create dialog; Tasks, Ideas, and Projects also accept `?view=<id>` to open a record
- **Deactivate** — the trash button opens `ConfirmDeactivateDialog`, which names the record and asks before deactivating it
- **Toast notifications** for success and errors
- **Loading spinners** and **empty states** with icons

### 8.1 Dashboard (`pages/Dashboard.tsx`)

The landing page (`/`). It shows insights computed in the browser from your active action items. It does not list individual records; that is what My Board is for.

**Layout (top to bottom):**
1. **Quick Create Bar** — Pill buttons for work, personal, learning, idea, meeting, project, account, and contact. Each one navigates to the matching page with `?new=true`, which opens the create dialog there. The work, personal, and learning buttons also set the task type.
2. **KPI Cards** — Total items, completion rate, in progress, and high/top priority.
3. **Status Breakdown** — SVG donut chart of action items by status, with the total in the center and a legend beside it.
4. **Priority Distribution** — Horizontal bar chart by priority, with a combined high and top priority count below it.
5. **Task Types** — Stacked proportional bar plus a horizontal bar chart for personal, work, and learning.
6. **Items by Account** — Horizontal bar chart of the 8 accounts with the most action items. Items without an account are grouped as "Unassigned".

**Charts and styling:** The bar charts use Recharts. Cards have a translucent glass style and a short staggered entrance animation (Framer Motion).

**Data loaded on mount:** Active action items only, up to the 100-record query limit. The figures cover those records.

### 8.2 My Board (`pages/MyBoard.tsx`)

The kanban-style workspace (`/board`) for day-to-day work. Records open, save, and deactivate here without leaving the page.

**Layout (top to bottom):**
1. **Quick Create Bar** — Pill buttons for task, personal, learning, idea, meeting, account, contact, project, and impact. Each opens a dialog on the board. The task, personal, and learning buttons pre-set the task type. Tasks and impacts saved without a date get today's date.
2. **Parking Lot Bar** — Collapsible lime green (`#84cc16`) bar holding up to 5 bookmarked items. Click an action item or idea to open it on the board; a project opens on the Projects page. X removes an item. The collapsed state is remembered, and the bar expands by itself when you drag an item over it.
3. **Three columns** that fill the remaining height, each with an item count:

| Column | Shows | Order |
|--------|-------|-------|
| **Work** (double width) | Action items that are not complete. A w/p/l/a toggle switches between work, personal, learning, and all | Top priority first, then by date (oldest first) |
| **Projects** | Projects with account | By name |
| **Ideas** | Ideas with category and account | Newest first |

**Working with tiles:**
- **Open** — Click a tile for a 70vw view/edit dialog with NotesTimeline, using the same inline edit pattern as the record pages.
- **Reorder** — Drag a tile within its column. The order is saved per column in localStorage (`og-dash-work-order`, `og-dash-personal-order`, `og-dash-learning-order`, `og-dash-all-order`, `og-dash-project-order`, `og-dash-idea-order`).
- **Park** — Click the car icon, or drag the tile onto the Parking Lot bar.
- **Color** — Hover to show the color dots. On action items and ideas they set the Dataverse priority; on projects and parked items they are visual only.
- **Deactivate** — Click the trash icon and confirm. This also removes the item from the Parking Lot.
- **Tooltips** — Hover over a work, project, or parked tile to see its details.

**Active/inactive toggle:** Each column header has an A/I toggle that reloads the column with active or inactive records.

**Data loaded on mount:** Accounts, contacts, impacts, meeting summaries, action items, projects, and ideas from Dataverse, and parked items from localStorage.

### 8.3 Accounts (`pages/Accounts.tsx`)

Full CRUD management for customer accounts.

**Main View:** List columns: Account Name (clickable), Parent Account, Actions (Edit, Deactivate). Tiles show name and parent account.

**View Dialog:** Three-column layout showing all related records:
- **Column 1:** Contacts, Tasks, Ideas — each with inline "Add" buttons
- **Column 2:** Impacts, Meetings — each with inline "Add" buttons (tasks and impacts saved without a date get today's date)
- **Column 3:** Notes Timeline component

**Forms:** Name (required), Parent Account (dropdown of existing accounts)

### 8.4 Contacts (`pages/Contacts.tsx`)

CRUD for contact records linked to accounts.

**Main View:** List columns: Name (clickable), Email, Phone, Job Title, Account, Actions. Tiles show the same details.

**View Dialog:** Contact details in a 2-column grid + Related Ideas section (full width below)

**Forms:** First Name, Last Name (required), Email, Phone, Job Title, Account (dropdown)

### 8.5 Action Items / Tasks (`pages/Tasks.tsx`)

Task management with status tracking.

**Main View:** Toolbar with a Work/Personal/Learning/All filter (defaults to Work). List columns: Date, Name (clickable), Status, Priority, Type, Customer, Actions. Tiles show date, status, priority, and customer, and are tinted by priority; hover for the color dots that change it.

**View Dialog:** Two-column layout — Details (name, description, date, status, priority, type, customer, created on) on the left, Notes Timeline on the right

**Forms:** Name (required), Date (today if left blank), Account (dropdown), Task Status (6-option dropdown), Priority (4-option dropdown), Task Type (Personal/Work/Learning dropdown), Description (textarea). `?new=true&type=work` or `&type=learning` pre-selects the type and switches the list filter to match.

**Task Status Workflow:** Recognized/Pondering → In Progress → Pending Communication → On Hold → Wrapping Up → Complete

**Task Priority Options:** Low... but on deck for sure | Eh... Get to it when you can | Top priority... no kidding! | High... next in line after top priority...

### 8.6 Ideas (`pages/Ideas.tsx`)

Idea pipeline with technology categorization.

**Main View:** List columns: Name (clickable), Category, Account, Contact, Actions. Tiles show category, account, and contact, and are tinted by priority; hover for the color dots that change it.

**View Dialog:** Two-column layout — Details on the left, Notes Timeline on the right

**Forms:** Name (required), Description (textarea), Category (9-option dropdown), Priority (4-option dropdown), Account, Project, and Contact (dropdowns)

### 8.7 Projects (`pages/Projects.tsx`)

Project tracking with notes.

**Main View:** List columns: Name (clickable), Description, Account, Actions. Tiles show account and description; their color dots are visual only.

**View Dialog:** Two-column layout — Details on the left, Notes Timeline on the right. Supports `?view=<id>` query parameter to auto-open a specific project's view dialog.

**Forms:** Name (required), Account (dropdown), Description (textarea)

### 8.8 Impacts (`pages/Impacts.tsx`)

Tracking business impacts.

**Main View:** List columns: Date, Name (clickable), Description, Account, Actions. Tiles show date, account, and description.

**View Dialog:** Simple detail view (no notes timeline)

**Forms:** Name (required), Date (required), Account (dropdown), Description (textarea)

### 8.9 Meeting Summaries (`pages/MeetingSummaries.tsx`)

Meeting documentation with extended text support.

**Main View:** List columns: Date, Name (clickable), Account, Summary, Actions. Tiles show date, account, and summary.

**View Dialog:** Details (name, date, account, project) with the summary below

**Forms:** Name (required), Date, Account and Project (dropdowns), Summary (textarea, 5000 characters max with a live counter)

**Dialog width:** 700px (wider than standard to accommodate summary text)

### 8.10 Personal (`pages/Personal.tsx`)

Dedicated page for personal action items (task type = Personal).

**Main View:** Page header with Sparkle icon and "personal" title, search box for filtering by name, and a list/tile view toggle (remembered as `og-personal-view-mode`, defaults to tiles). List columns: Date, Name (clickable), Status, Priority, Account, Actions. Tiles are tinted by priority, with the same color dots as Tasks. Completed items are hidden.

**View Dialog:** Same inline edit pattern as Tasks — details on the left, Notes Timeline on the right. It also has a Deactivate button.

**Forms:** Name (required), Description (textarea), Date (required), Account (dropdown), Status (6-option dropdown), Priority (4-option dropdown). The task type is always Personal. Supports `?new=true`.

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

**Layout:** Centered card on blue gradient background with:
- Checkmark-in-circle icon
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
3. You will land on the **Dashboard** showing insights from your action items

### Navigation

The **sidebar** (left) organizes pages into sections:

| Section | Pages |
|---------|-------|
| **insights** | dashboard, my board |
| **activity** | tasks, personal, ideas, meetings |
| **core** | accounts, contacts, projects |
| **capture** | impacts |
| *(Bottom)* | about this site |

- Click the **chevron** at the top of the sidebar to collapse/expand it
- The current page is highlighted in blue

### Dashboard

- **Quick Create Bar** — Click a button to go to the matching page with its create dialog open. The work, personal, and learning buttons set the task type for you.
- **KPI Cards** — Total items, completion rate, in progress, and high/top priority
- **Charts** — Action items by status, priority, task type, and account

### My Board

- **Quick Create Bar** — Create any record in a dialog without leaving the board
- **Parking Lot** — Keep up to 5 items handy in the bar above the columns. Click a tile's **car icon** or drag it onto the bar; click **X** to remove it. Click the bar's header to collapse or expand it.
- **Work Column** — Switch between work, personal, learning, and all with the **w/p/l/a** toggle. Completed items are hidden.
- **Projects and Ideas Columns** — Click a tile to view or edit it, with its notes
- **Reorder** — Drag a tile up or down within its column
- **Priority Colors** — Hover over a tile and click a dot. On action items and ideas this changes the priority.
- **Active/Inactive** — Use the **A/I** toggle in a column header to see deactivated records
- **Deactivate** — Click a tile's **trash icon** and confirm

### Working with Records

**Creating a record:**
1. Navigate to the relevant page (e.g., Action Items)
2. Click the **"New"** button in the top-right
3. Fill in the form fields and click **Save**
4. Alternatively, use the Quick Create bar on the Dashboard or My Board

**Viewing a record:**
- Click the **name** of any record in list view, or its tile in tile view, to open its view dialog
- View dialogs show all details plus related records (where applicable)

**Editing a record:**
- Open the view dialog, then click **Edit** — fields switch inline from read-only to editable
- Modify the fields and click **Save** — button disables with a spinner while saving
- Click **Cancel** to discard changes and return to view mode

**Deactivating a record:**
- Click the **trash icon** in the list view, on a My Board tile, or **Deactivate** in the view dialog on the Personal page
- Confirm in the dialog that appears
- Deactivated records are hidden, not deleted. To see inactive action items, projects, and ideas, use the **A/I** toggle on My Board.

### Notes & Attachments

Notes are available on **Accounts**, **Action Items**, **Ideas**, and **Projects**.

- Open a record's view dialog to see its **Notes Timeline** (right column)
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
│   ├── ConfirmDeactivateDialog.tsx # "Are you sure?" dialog for deactivating
│   ├── CopilotChat.tsx # Floating Copilot Studio chat widget
│   ├── NotesTimeline.tsx # Reusable notes with attachments
│   └── TileColorPicker.tsx # Priority/color dots on tiles
├── context/            # React context providers
│   ├── NotificationContext.tsx # Toast notifications
│   └── ThemeContext.tsx # Dark/light mode state and persistence
├── pages/              # Route-level page components (Dashboard, My Board, one per entity, About)
├── services/           # API layer
│   └── dataverseService.ts # All Dataverse Web API calls
├── types/              # TypeScript interfaces and type definitions
│   └── index.ts        # All entity interfaces + choice field types
├── utils/              # Utility functions
│   ├── formatDate.ts   # Date formatting helper
│   ├── parkingLot.ts   # Parking lot (bookmarks) localStorage management
│   └── tileColors.ts   # Tile color/priority mapping and storage
├── App.tsx             # Root component (providers + routing)
└── index.tsx           # React DOM entry point
```

### Coding Conventions

- **Functional components** with hooks — no class components
- **Fluent UI v9** for all UI elements (DataGrid, Dialog, Dropdown, Card, etc.)
- **TypeScript interfaces** centralized in `src/types/index.ts`
- **All API calls** go through `dataverseService.ts` via the shared `apiRequest` helper
- **Dataverse lookups** use `@odata.bind` syntax for writes, `$expand` for reads
- **Minimal abstractions** — straightforward code preferred over complex patterns
- **makeStyles** for component-scoped styles (Griffel CSS-in-JS)
- **Inline Edit Pattern** — View dialogs toggle between read-only and editable mode via `isEditing` state. `openView` resets `isEditing(false)` and `editingId(null)` to prevent edit state leaking between records.
- **Save Progress Pattern** — All save/update/deactivate handlers use `saving` state: `setSaving(true)` at start, `setSaving(false)` in `finally`. Buttons show `disabled={saving}` with `<Spinner size="tiny" /> Saving...` to prevent double-submissions.
- **Deactivate Pattern** — All entity pages use deactivation (`statecode: 1`) instead of hard deletion. All fetch queries filter by `statecode eq 0` to show only active records. Annotations (notes) still use actual deletion.

### Adding a New Entity Page

1. Define the TypeScript interface in `src/types/index.ts`
2. Add CRUD functions in `src/services/dataverseService.ts`
3. Create the page component in `src/pages/`
4. Add the route in `App.tsx`
5. Add the nav item in `AppShell.tsx`
6. Update the `pageTitles` record in `AppShell.tsx`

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
| `framer-motion` | Entrance animations for dashboard cards and board tiles |
| `react` | UI framework |
| `react-dom` | React DOM renderer |
| `react-router-dom` | Client-side routing |
| `react-scripts` | Create React App build tooling |
| `recharts` | Dashboard bar charts |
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
