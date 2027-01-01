# My Work — Architecture

**Application Name:** My Work
**Version:** 0.1.0
**Last Updated:** December 2026

---

## 1. High-Level Architecture

My Work is a React single-page application (SPA) served at https://www.ohgeesolutions.com/work/. It is built in this repo and deployed inside the `og-portal` Azure Static Web App (see [section 7](#7-deployment-architecture)). It connects to Microsoft Dataverse via the Web API for all data operations and embeds a Copilot Studio agent for conversational AI assistance.

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser                               │
│                                                              │
│   ┌──────────────────────────────────────────────────────┐  │
│   │              My Work React SPA                          │  │
│   │                                                       │  │
│   │   ┌─────────────┐  ┌──────────┐  ┌───────────────┐  │  │
│   │   │  AppShell    │  │  Pages   │  │ CopilotChat   │  │  │
│   │   │  (sidebar +  │  │  (CRUD)  │  │ (Bot Framework│  │  │
│   │   │   top bar)   │  │          │  │  Web Chat)    │  │  │
│   │   └──────┬───────┘  └────┬─────┘  └──────┬────────┘  │  │
│   │          │               │               │            │  │
│   │          │        ┌──────▼──────┐  ┌─────▼─────────┐ │  │
│   │          │        │ shared lists│  │ Direct Line   │ │  │
│   │          │        │ + dataverse │  │ + SSO token   │ │  │
│   │          │        │ Service.ts  │  │ (on demand)   │ │  │
│   │          │        └──────┬──────┘  └──────┬────────┘ │  │
│   └──────────┼───────────────┼────────────────┼──────────┘  │
│              │               │                │              │
└──────────────┼───────────────┼────────────────┼──────────────┘
               │               │                │
        ┌──────▼───────┐  ┌───▼────────┐  ┌───▼──────────────┐
        │  Azure AD     │  │ Dataverse  │  │ Copilot Studio   │
        │  (MSAL)       │  │ Web API    │  │ Agent            │
        │               │  │ v9.2       │  │ (Bot Framework)  │
        └──────────────┘  └────────────┘  └──────────────────┘
```

---

## 2. Technology Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| UI Framework | React 19 + TypeScript | Component-based SPA |
| Build Tool | Vite 8 | Dev server, production build, on-demand loading of the chat |
| Tests | Vitest + Testing Library (jsdom) | Unit and component tests, run with `npm test` |
| Component Library | Fluent UI v9 | Microsoft design system |
| Charts | Recharts 2.15 | Horizontal bar charts on the Insights tab of Home |
| Authentication | MSAL.js (@azure/msal-react) | Azure AD OAuth 2.0 / OIDC |
| Routing | React Router v7 (`HashRouter`) | Client-side navigation |
| Backend Data | Microsoft Dataverse Web API | OData v4 REST API |
| AI Assistant | Copilot Studio + Bot Framework Web Chat | Conversational agent |
| Hosting | Azure Static Web Apps (through `og-portal`) | Global CDN, auto SSL |
| Font | Inter (Google Fonts) | All UI text |
| Styling | Griffel (makeStyles) | CSS-in-JS, component-scoped; colors come from the Fluent theme tokens, so dark and light mode need no CSS of their own |

There is no animation library. Framer Motion was removed in the December 2026 redesign, together with the glass (blurred, see-through) card styles and their `--glass-*` CSS variables.

---

## 3. Authentication Flow

```
┌──────────────┐         ┌────────────────┐
│ User visits  │         │ MSAL checks    │
│ My Work        ├────────►│ session cache   │
└──────────────┘         └───────┬────────┘
                                 │
                    ┌────────────┼────────────┐
                    │            │            │
               HAS TOKEN    NO TOKEN    INTERACTION
                    │            │        REQUIRED
                    ▼            ▼            │
          ┌────────────────┐ ┌──────────┐    │
          │ TokenProvider  │ │ Login    │    │
          │ Setup          │ │ Page     │◄───┘
          │ acquires token │ │ "Sign in │
          │ sets provider  │ │ with MS" │
          └────────┬──────┘ └──────────┘
                   │
                   ▼
          ┌────────────────┐
          │ AppShell +     │
          │ Route Pages    │
          │ (full app)     │
          └────────────────┘
```

1. `App.tsx` creates a `PublicClientApplication` instance from MSAL config
2. `MsalProvider` wraps the entire component tree
3. `AuthenticatedTemplate` / `UnauthenticatedTemplate` conditionally render:
   - **Unauthenticated** -> Login page with "Sign in with Microsoft" button
   - **Authenticated** -> `TokenProviderSetup` -> `AppShell` with all routes
4. `TokenProviderSetup` waits for `InteractionStatus.None`, then calls `setTokenProvider()`:
   - Tries `acquireTokenSilent` first (cached/refreshed token)
   - Falls back to `acquireTokenPopup` if interaction is required
5. Once the token provider is set, all child components can make authenticated Dataverse API calls

### Token Scopes

| Scope | Used For |
|-------|----------|
| `https://og-dv.crm.dynamics.com/.default` | All Dataverse Web API calls |
| `api://3c6a1f01.../mcs-read-scope` | Copilot Studio SSO token exchange |

---

## 4. Security Architecture

### Authentication Controls

- Azure AD single-tenant authentication required for all access
- MSAL.js handles OAuth 2.0 authorization code flow with PKCE
- Tokens stored in session storage (cleared on tab close)
- Silent token refresh with popup fallback

### Application Security

- No backend server -- all API calls go directly to Dataverse with user's delegated token
- Dataverse enforces row-level security based on the authenticated user
- No secrets in the source code or in the build. The app needs no `.env` file
- The Dataverse sign-in token is only ever sent to the Dataverse base URL. The service layer refuses any other address, including a "next page" link that points elsewhere
- Client-side routing uses `HashRouter`, so there are no server-side routes to protect
- `/work/*` is anonymous at the portal; MSAL is the only sign-in for this app

### Copilot Agent Security

- No Direct Line secret. The chat asks the agent's token endpoint in Copilot Studio for a short-lived conversation token, and that endpoint needs no secret
- The token endpoint will start a conversation for anyone who has its address. What protects the agent is its own sign-in (Entra ID, set in Copilot Studio to "Require users to sign in"): the first thing every conversation gets is a sign-in card, and nothing the agent can read or do is reachable before it is answered. Only accounts in the app's own tenant can sign in
- The agent's Dataverse tool uses the signed-in user's credentials, not its maker's. Through the agent a person can read and change only what they can already read and change in Dataverse. The first time, each user connects once: the agent replies with a link to its connection page, and answers when the connection shows as connected
- Both settings were turned on and checked on 31 December 2026. Before that, sign-in was "as needed" and the tool ran on the maker's connection, so a script with no sign-in could read, create and deactivate tasks through the agent. The same script now gets the sign-in card and no data
- If Web channel security ("Require secured access") is turned on in Copilot Studio, the token endpoint stops working. The chat would then need a server-side token exchange, which this app does not have
- The deploy checks stop a build that contains a Direct Line secret exchange from reaching the portal
- SSO token scoped to bot's custom API -- cannot access Dataverse. It tells the agent who the user is; the agent then reaches Dataverse through its own tool and that user's connection (section 8), not with this token
- User identity passed from MSAL account to bot context
- File uploads disabled in Web Chat

---

## 5. Data Architecture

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
   │  contacts   │  │  impacts  │  │ action items │  │   projects    │
   │             │  │           │  │              │  │               │
   │ contactid   │  │ impactid  │  │ actionitemid │  │  projectid    │
   │ firstname   │  │ name      │  │ name         │  │  name         │
   │ lastname    │  │ desc      │  │ date         │  │  desc         │
   │ email       │  │ date      │  │ desc         │  │               │
   │ phone       │  │           │  │ taskstatus   │  └───────┬───────┘
   │ jobtitle    │  └───────────┘  │ priority     │          │
   └──────┬──────┘                 │ tasktype     │          │
          │                        └──────┬───────┘          │
          │                               │                  │
          │    ┌──────────────────────┐   │                  │
          │    │ meeting summaries    │   │                  │
          │    │                      │   │                  │
          │    │ meetingsummaryid     │   │                  │
          │    │ name                 │   │                  │
          │    │ date                 │   │                  │
          │    │ summary              │   │                  │
          │    └──────────────────────┘   │                  │
          │                               │                  │
          ▼                               ▼                  ▼
   ┌──────────────┐               ┌──────────────┐
   │    ideas     │               │ annotations  │ (polymorphic)
   │              │               │              │
   │ ideaid       │               │annotationid  │──► accounts
   │ name         │               │subject       │──► action items
   │ desc         │               │notetext      │──► ideas
   │ category     │               │filename      │──► projects
   │ priority     │               │documentbody  │
   │              │               │isdocument    │
   │ ◄── account  │               └──────────────┘
   │ ◄── contact  │
   │ ◄── project  │
   └──────────────┘

Notes: Ideas and Meeting Summaries both have a `tdvsp_Project` lookup to the projects table.
```

### Table Reference

| Entity | Dataverse Table | Primary Key | Lookup to Account |
|--------|----------------|-------------|-------------------|
| Accounts | `accounts` | `accountid` | `parentaccountid` (self) |
| Contacts | `contacts` | `contactid` | `parentcustomerid` |
| Action Items | `tdvsp_actionitems` | `tdvsp_actionitemid` | `tdvsp_Customer` |
| Impacts | `tdvsp_impacts` | `tdvsp_impactid` | `tdvsp_Customer` |
| Ideas | `tdvsp_ideas` | `tdvsp_ideaid` | `tdvsp_Account` + `tdvsp_Contact` + `tdvsp_Project` |
| Projects | `tdvsp_projects` | `tdvsp_projectid` | `tdvsp_Account` |
| Meeting Summaries | `tdvsp_meetingsummaries` | `tdvsp_meetingsummaryid` | `tdvsp_Account` + `tdvsp_Project` |
| Notes / Attachments | `annotations` | `annotationid` | `objectid` (polymorphic) |

### OData API Patterns

**Reading data with expanded lookups:**
```
GET /accounts?$filter=statecode eq 0&$select=accountid,name&$expand=parentaccountid($select=accountid,name)&$orderby=name asc
Prefer: odata.maxpagesize=500
```
There is no `$top`. Dataverse answers with up to 500 rows and, when there are more, an `@odata.nextLink` address for the next page. `listRequest` follows it until there are no more pages (at most 40 pages, 20,000 rows, as a stop against a runaway loop), so a list always holds every record.

**Creating records with lookup binding:**
```json
POST /tdvsp_actionitems
{
  "tdvsp_name": "Follow up on proposal",
  "tdvsp_date": "2026-02-16",
  "tdvsp_Customer@odata.bind": "/accounts(guid-here)"
}
```

**Deactivation (soft delete):**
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
Each record type has an `activateXxx` function beside its `deactivateXxx`.

**Fetching inactive records (the Deactivated page, and the "Show deactivated" switch on My Board):**
```
GET /tdvsp_actionitems?$filter=statecode eq 1&$select=...&$orderby=...
```
All seven list functions accept an optional `statecode` parameter (0 for active, 1 for inactive; defaults to 0).

**Reading one record (the side panel):**
```
GET /tdvsp_actionitems(guid)?$select=...,statecode&$expand=tdvsp_Customer($select=accountid,name)
```
The single-record reads select the same columns as the lists, plus `statecode`, so the panel can tell that a record is deactivated and show it read-only.

**Saving one field (the side panel):**
```json
PATCH /tdvsp_actionitems(guid)
{
  "tdvsp_priority": 468510003
}
```
Each field in the side panel sends only its own value.

**Clearing a lookup:**
```json
PATCH /tdvsp_ideas(guid)
{
  "tdvsp_Project@odata.bind": null
}
```
The table name in a bind path is all lowercase: `/tdvsp_projects(guid)`. Dataverse rejects `/tdvsp_Projects(guid)`.

### Date-Only Columns

The date on an action item and on an impact is a date-only column. Dataverse returns it as midnight UTC, for example `2026-04-20T00:00:00Z`. Passed to `new Date()`, that value becomes the evening of April 19 in US time zones. `parseDate()` in `src/utils/formatDate.ts` reads such a value as the calendar day it names, and every page uses it (directly or through `formatDate()`). `isOverdue(date, status)` in the same file is the one definition of overdue: the date is before today and the status is not Complete. When the app writes today's date it sends the local day as `YYYY-MM-DD`.

---

## 6. Application Component Architecture

### Provider Hierarchy

```
MsalProvider                    <- Azure AD context
  └─ ThemeProvider              <- Dark/light mode context
       └─ FluentProvider        <- Fluent UI theme tokens
            └─ HashRouter       <- Client-side routing
                 ├─ AuthenticatedTemplate
                 │    └─ TokenProviderSetup   <- Dataverse token gating
                 │         └─ Routes (AppShell + pages)
                 │              └─ NotificationProvider       <- Toasts
                 │                   └─ RecordPanelProvider   <- Which record is open
                 └─ UnauthenticatedTemplate
                      └─ LoginPage
```

`NotificationProvider` and `RecordPanelProvider` are created inside `AppShell`, so they wrap every page. `AppShell` also mounts `RecordPanelHost`, `CommandBar`, and `CopilotChat` once, beside the page outlet.

### Key Components

| Component | File | Purpose |
|-----------|------|---------|
| AppShell | `components/AppShell.tsx` | Sidebar nav + top bar (page title, Search or create, theme switch) + main content area |
| CommandBar | `components/CommandBar.tsx` | Ctrl+K dialog: find a record, go to a page, create a task or an idea |
| RecordPanel | `components/RecordPanel.tsx` | The side panel (Fluent `OverlayDrawer`) and its self-saving fields |
| PanelActions | `components/PanelActions.tsx` | Park and Deactivate buttons for the panel header |
| Pill | `components/Pill.tsx` | Status and priority pills, and the menu versions that change a value in place |
| Segmented | `components/Segmented.tsx` | Labelled filter control for the task type filter |
| ConfirmDeactivateDialog | `components/ConfirmDeactivateDialog.tsx` | "Are you sure?" dialog for deactivating a record |
| CopilotChat | `components/CopilotChat.tsx` | The rocket button and the chat window's frame. Downloads the chat the first time it is used |
| CopilotChatBody | `components/CopilotChatBody.tsx` | One conversation with the Copilot Studio agent (Bot Framework Web Chat) |
| LoadFailed | `components/LoadFailed.tsx` | "Couldn't be loaded" with Try again, and "couldn't be refreshed" above rows loaded earlier |
| DeactivatedNotice | `components/DeactivatedNotice.tsx` | The warning with a Restore button on a deactivated record's panel |
| NotesTimeline | `components/NotesTimeline.tsx` | Reusable notes with attachments |
| RecordPanelHost | `panels/RecordPanelHost.tsx` | Renders the panel for the open record; one panel file per record type sits beside it |
| RecordPanelContext | `context/RecordPanelContext.tsx` | The stack of open records, plus `notifyDataChanged` / `useDataChanged` |
| NotificationContext | `context/NotificationContext.tsx` | Toast notifications |
| ThemeContext | `context/ThemeContext.tsx` | Dark/light mode state + localStorage persistence |
| listCache | `data/listCache.ts` | The shared lists: loaded once, shown at once, refreshed quietly |
| records | `data/records.ts` | One entry per record type: its names, how to load, activate and deactivate it, and its lists |
| useList | `hooks/useList.ts` | A page's view of one shared list: `items`, `loading`, `failed`, `reload` |
| useRecord | `hooks/useRecord.ts` | The record for a side panel: from the list at once, then refreshed |
| useRecordState | `hooks/useRecordState.ts` | Restore a record, and the "deactivated" toast with Undo |
| useMediaQuery | `hooks/useMediaQuery.ts` | Whether the screen is narrow (720px and under) |
| useLookups | `hooks/useLookups.ts` | Account, contact, and project lists for the panel dropdowns (the shared lists) |
| copilotService | `services/copilotService.ts` | Gets the chat's conversation token from the agent's token endpoint |
| steadyConnection | `utils/steadyConnection.ts` | Keeps the chat's connection open across Web Chat remounts |
| taskMeta | `utils/taskMeta.ts` | The one definition of status, priority, and type names, colors, and order |
| dataverseService | `services/dataverseService.ts` | Centralized API layer |

### Record Side Panel

Every record opens in the same place: a drawer on the right, over whatever page is showing.

1. A page, a board card, a Home row, a parked tile, or the command bar calls `openRecord({ type, id })` from `useRecordPanel()`
2. `RecordPanelProvider` puts the record on a stack. `RecordPanelHost` renders the panel for the record on top: `TaskPanel`, `IdeaPanel`, `ProjectPanel`, `MeetingPanel`, `ImpactPanel`, `AccountPanel`, or `ContactPanel`
3. The panel calls `useRecord(type, id)`. If the record is in a shared list, it shows at once; a single-record read then refreshes it. If that refresh fails, the copy from the list stays
4. Each field saves itself. A text or date field saves on blur or Enter; a dropdown saves when a value is picked. The field calls its `onSave`, which PATCHes only that field
5. `RecordPanel` counts the saves in flight and shows "Saving..." and then "Saved" in the header. If a save fails, the field puts the old value back and a toast names the field
6. After a save, the panel calls `notifyDataChanged(type)`. The shared lists that show that kind of record refresh quietly, so the list behind the panel is never stale

Opening a record from inside another panel (a contact from an account, for example) pushes it on the stack and shows a Back button. A deactivated record (`statecode` 1) opens read-only with a warning, a Restore button, and no Park or Deactivate button.

There is no view mode and edit mode, and no Save button. Creating a record is the exception: each page keeps a "New" dialog with Save and Cancel.

### Shared Lists

Before December 2026 every page loaded its own list each time it was opened, behind a spinner, and the command bar loaded all seven again. Now there is one copy of each list for the whole app (`data/listCache.ts`).

| Situation | What happens |
|-----------|--------------|
| First visit to a page | The list loads; the page shows its spinner once |
| Coming back to a page | The rows show at once. If the list is more than 30 seconds old, it is refreshed behind them |
| Two places ask for the same list at once | One request is made and both get the answer |
| A record is created, changed, deactivated or restored | `notifyDataChanged(type)` refreshes every list that shows that kind of record. An answer that was already on its way when the change happened is thrown away |
| A load fails with nothing to show | "The tasks couldn't be loaded", with Try again |
| A refresh fails with rows already showing | The rows stay, under "The tasks couldn't be refreshed" |

A list is described once, in `data/records.ts`, as a `ListDef`: its key, the kinds of record that should refresh it, and how to load it. Each record type has an active list and an inactive one. The inactive lists feed the Deactivated page and the "Show deactivated" switch on My Board.

### Deactivate and Restore

A record is never deleted (notes are the exception). Deactivating sets `statecode` to 1 and restoring sets it back to 0. There are three ways back:

- **Undo** on the "deactivated" message, for eight seconds
- **Restore** on the warning at the top of a deactivated record's panel
- The **Deactivated** page, which lists every deactivated record by kind

### Small Screens and Keyboard

At 720px wide and under, the sidebar starts closed. Opening it lays it over the page, with a dimmed backdrop, instead of squeezing the page. It closes when a page is chosen, the backdrop is tapped, or Escape is pressed. The chat window is never larger than the screen.

"Skip to content" is the first Tab stop on every page. The current page is marked for screen readers, and the sidebar's open and close button has a name.

### Command Bar

`CommandBar` is one dialog for search, navigation, and quick create. Ctrl+K (Cmd+K on a Mac) or the "Search or create" box in the top bar opens it.

- It searches the seven shared lists. Lists that a page has already loaded give results at once; the rest load when the bar opens
- Typing filters the records by name (names that start with the text come first, at most 8 are shown) and the page and form entries by label
- Typed text can be turned straight into a record: a task, a personal task, or an idea. A task is created with today's date and the Pondering status. The new record then opens in the side panel
- "New ..." entries navigate to the record's page with `?new=true`, which opens that page's New dialog

### Browser Storage

Nothing below is stored in Dataverse. It is kept per browser in `localStorage`.

| Key | Holds |
|-----|-------|
| `og-central-theme` | Dark or light mode |
| `og-central-parking-lot` | The parked records (up to 5) |
| `og-board-parking-collapsed` | Whether the parking lot bar is closed |
| `og-board-type-filter` | The task type filter on My Board (default Work) |
| `og-home-type-filter` | The task type filter on Home (default All) |
| `og-<page>-view-mode` | List or tile view, one key per record page |

The redesign stopped using `og-tile-colors` and the six `og-dash-*-order` keys. Old values are ignored.

### API Service Layer

All Dataverse calls route through a single `apiRequest` helper in `dataverseService.ts`:

- Acquires a fresh bearer token via the registered token provider on every call
- Sets standard OData headers (`OData-MaxVersion: 4.0`, `OData-Version: 4.0`)
- POST/PATCH requests include `Prefer: return=representation`
- Returns parsed JSON for successful responses; `null` for 204
- `listRequest` reads a whole list, following `@odata.nextLink` 500 rows at a time
- Refuses to call any full URL that is not under the Dataverse base URL
- Exported functions cover CRUD for all 7 entities + annotations + related records
- Each entity also has a single-record read (`getAccount`, `getCustomer`, `getActionItem`, `getImpact`, `getIdea`, `getMeetingSummary`, `getProject`) for the side panel
- Update functions accept `null` for a lookup's `@odata.bind` value, which clears the lookup
- Concurrent calls share one token request, so loading several lists at once does not open several token requests

---

## 7. Deployment Architecture

My Work has no deployment of its own. This repo holds the source. The private `og-portal` repo holds a copy of the compiled build in `public/work/` and publishes it with the rest of the portal.

```
dv-front-end                          og-portal                       Azure Static Web Apps
npm run deploy:portal  -- copy -->    public/work/  -- push main -->  www.ohgeesolutions.com/work/
(test, build, check)                                (GitHub Actions)
```

### Hosting

| Item | Value |
|------|-------|
| URL | https://www.ohgeesolutions.com/work/ |
| Host | The `og-portal` Azure Static Web App (resource details are in that repo's docs) |
| Pipeline | GitHub Actions in `og-portal`, on push to `main` |
| Sign-in | `/work/*` is anonymous at the portal, so users sign in once, through MSAL |
| Bare domain | `ohgeesolutions.com` redirects to the portal home page, not to My Work |
| Previous host | The `dv-front-end` Static Web App in `rg-og-dv-spa-etc`, parked for rollback. **Do not deploy to it.** |

### Settings the `/work` Path Depends On

| Setting | File | What breaks without it |
|---------|------|------------------------|
| `base: "/work/"` | `vite.config.ts` | Scripts and styles are requested from the portal root and fail to load |
| `HashRouter` | `src/App.tsx` | Refreshing or opening a link to an inner page returns a 404 |
| `import.meta.env.BASE_URL` in image paths | `src/components/CopilotChat.tsx`, `CopilotChatBody.tsx` | Chat images are requested from the portal root and fail to load |
| `window.location.origin + "/work/"` for both redirect URIs | `src/auth/msalConfig.ts` | Sign-in returns to the portal home page and loops |

The Entra app registration must list `https://www.ohgeesolutions.com/work/` and `http://localhost:3000/work/` as SPA redirect URIs.

### Build and Deploy

One command, from this repo, with `og-portal` checked out beside it on an up-to-date `main`:

```bash
npm run deploy:portal             # stops after the copy, and prints the git commands to publish
npm run deploy:portal -- --push   # also commits and pushes og-portal, which publishes
```

`scripts/deploy-to-portal.ts` does this, in order, and stops at the first thing that goes wrong:

1. Checks that the portal repo is where it expects (`../og-portal`, or the folder named in `PORTAL_REPO`)
2. Runs the tests
3. Builds (`npm run build`, which type-checks first)
4. Checks the build is fit for `/work` (`scripts/portal-build.ts`): every file `index.html` asks for is under `/work/`, the sign-in and sign-out addresses both end in `/work/`, and no script exchanges a Direct Line secret
5. Replaces `og-portal/public/work` with the build, leaving out `staticwebapp.config.json` (it would clash with the portal's own) and `bartel/` (the portal gets that page from another repo)
6. With `--push`: commits `public/work` in the portal repo, naming the commit of this repo that was built, and pushes. It refuses if the portal is not on `main`

The portal is not touched until steps 1 to 4 have passed. To undo a release, revert that commit in `og-portal` and push.

### Environment Variables

| Variable | Purpose | Set At |
|----------|---------|--------|
| `VITE_COPILOT_TOKEN_ENDPOINT` | Optional. Points the chat at another agent's token endpoint. Not a secret | `.env` file (build-time) |
| `PORTAL_REPO` | Optional. Where the portal repo is, if not `../og-portal` | Shell, when running `npm run deploy:portal` |

None is required, and none is a secret. The dev server port is fixed at 3000 in `vite.config.ts`, because sign-in is only registered for that address.

Azure Static Web Apps handles HTTPS enforcement, global CDN, and automatic SSL. Routes and response headers come from `og-portal`'s `staticwebapp.config.json`; the copy in this repo's `public/` folder is not used in production.

---

## 8. Copilot Studio Integration

### Architecture

```
CopilotChat (rocket button + window frame, always loaded)
  1. User clicks rocket button
  2. Download CopilotChatBody and Web Chat (first time only)
         │
         ▼
CopilotChatBody (one conversation)
  3. Acquire SSO token (MSAL)
  4. GET a conversation token from the agent's token endpoint (no secret)
  5. Create Direct Line connection
  6. Create Web Chat store (answers the sign-in card)
  7. Send startConversation event
  8. Render Bot Framework Web Chat
  9. Close hides the window and keeps the conversation;
     the reset button ends it and starts a new one
         │
         ▼
Copilot Studio token endpoint              Bot Framework Direct Line
  *.environment.api.powerplatform.com  ->    directline.botframework.com
         │
         ▼
Microsoft Copilot Studio Agent
  SSO: sign-in card, answered with signin/tokenExchange
  Greeting: startConversation event trigger
```

### SSO Token Exchange Flow

1. App acquires an Entra ID token for the agent's custom scope
2. The agent opens the conversation with a sign-in card. The card says it will also accept a token the user already has
3. Web Chat store middleware (`src/utils/signInExchange.ts`) sees the card, holds it back, and sends the token in a `signin/tokenExchange` invoke activity
4. The agent checks the token and knows who the user is. It greets them
5. The card is never shown. If there is no token, or the agent does not take it, the card is shown after all and the user signs in by hand

The agent requires sign-in for every conversation, so this runs each time the chat is opened or cleared. It was first run and checked on 31 December 2026 (see Copilot Agent Security in section 4). Microsoft's guidance is one app registration for the agent's sign-in and another for the page that hosts the chat; this app uses one for both, and the exchange works with it.

### The First Question: Connecting Once

The agent's Dataverse tool runs as the signed-in user, so each user needs a Dataverse connection for the agent. The first time a person asks something, the agent replies "Let's get you connected first" with an **Open connection manager** link and **Retry** and **Cancel** buttons. The link opens a Copilot Studio page that lists Microsoft Dataverse and connects it with the account already signed in. The answer then arrives in the chat; **Retry** asks again if it does not. Later conversations go straight to the answer.

### How the Agent Reads the Data

The agent has one tool, the Microsoft Dataverse MCP Server, and no knowledge sources. The tool lets it look up a table's columns, run a query, and create or update a record.

Its instructions are in `agent/instructions.md`, word for word what is in Copilot Studio. They say which tables My Work uses and what the app's words mean:

| The user says | The agent reads |
|---------------|-----------------|
| task, action item, to-do | `tdvsp_actionitem` |
| idea | `tdvsp_idea` |
| project | `tdvsp_project` |
| meeting | `tdvsp_meetingsummary` |
| impact | `tdvsp_impact` |
| account, contact | `account`, `contact` |

They also say what "open", "overdue" and "waiting on others" mean, to ask before changing anything, to deactivate instead of delete, and to answer in short lists that fit the chat window.

Two more things make the agent usable in a conversation, both found on 31 December 2026:

- **What day it is.** The agent knows only the UTC date, which on a US evening is already tomorrow, and the time zone the chat sends does not reach it. So the chat puts the user's own date on every message (`channelData.localDate`, from `src/utils/localDateStamp.ts`), and one line of the instructions reads it with a formula: `{Text(System.Activity.ChannelData.localDate)}`. Copilot Studio works out anything between braces before the agent reads the instructions, so braces must stay out of them otherwise.
- **"Use general knowledge" is on** (Copilot Studio: Settings > Generative AI). With it off, Copilot Studio discards every reply that does not come straight from a Dataverse lookup, such as a question back to the user or a follow-up answered from the conversation, and the user gets "I'm not sure how to help with that". The instructions keep the agent to the user's work.

Why they are needed: Dataverse has a built-in table called Task, and the app's tasks are in a table called Action Item. With no instructions the agent searched for "tasks", found the built-in table, read it, and answered that there were none. That was found and fixed on 31 December 2026. When the instructions change, change the file and the agent together, publish the agent, and ask it "What tasks do I have?" with a task in the app.

### Loading on Demand

Bot Framework Web Chat is about two thirds of the app's code. It is in its own file, which the browser fetches only when the rocket is first clicked (or a moment earlier, when the pointer or the keyboard reaches the rocket).

| | Before | After |
|---|--------|-------|
| Downloaded when the app opens | 5.1 MB (1.29 MB compressed) | 1.6 MB (0.43 MB compressed) |
| Downloaded when the chat is first opened | nothing more | 3.5 MB (0.87 MB compressed) |

If the chat file can't be fetched, the failure stays inside the chat window: it says the assistant couldn't be loaded and offers to reload the page, and the rest of the app carries on. This happens when a new version is published while a page is open, because the file that page asks for is no longer on the server. An error boundary (`ChatGuard` in `CopilotChat.tsx`) handles it. Without one, the failed fetch would blank the whole app.

### Keeping the Connection Steady

Web Chat stops listening and ends its connection whenever it is removed from the page. In development, React removes and re-adds every new component once, to surface bugs. That first removal used to land in the middle of connecting and left the chat stuck. `steadyConnection` gives Web Chat a stand-in: the real connection is opened once, Web Chat's request to end it is ignored, and `CopilotChatBody` ends it when the conversation is over.

---

## 9. Design System

### Theme

- **Brand palette:** `ogBrand` based on `#4a9eff` blue
- **Font:** Inter everywhere (Google Fonts)
- **Dark theme:** `#0a0c10` bg, `#12151c` surface1, `#1a1e28` surface2
- **Borders:** `#252a36` -- subtle 1px borders preferred over shadows
- Cards: 8px borderRadius, 1px border, no boxShadow
- **Text:** nothing is smaller than 12px. Muted and secondary text is set for a contrast of at least 4.5:1 on page, card, and board-column backgrounds (dark: `#a3a9b8`, `#8b92a5`, `#7f8698`; light: `#5c6377` for the most muted text)

### Color

There is one accent color: the brand blue. Pages, icons, and list borders have no color of their own. Color is used only where it carries meaning:

- **The current page** in the sidebar, primary buttons, and links use the brand blue
- **Status and priority** use the colors below, always with the name beside them
- **Overdue dates** are red

| Value | Color | Hex |
|-------|-------|-----|
| Status: Pondering | Gray | `#9ca3af` |
| Status: In progress | Blue | `#4a9eff` |
| Status: Pending comm. | Amber | `#f59e0b` |
| Status: On hold | Purple | `#a78bfa` |
| Status: Wrapping up | Cyan | `#06b6d4` |
| Status: Complete | Green | `#3dd68c` |
| Priority: Low | Gray | `#9ca3af` |
| Priority: Eh | Blue | `#4a9eff` |
| Priority: High | Amber | `#f59e0b` |
| Priority: Top priority | Red | `#ef4444` |

These values, the short names, and the display order live in `src/utils/taskMeta.ts`. No page defines its own copy.

### Pills

`Pill.tsx` draws status and priority as a small pill: a colored dot and the name. Only High and Top priority get a tinted background. `StatusChoice` and `PriorityChoice` are the same pills with a menu, used where a value can be changed without opening the record (Tasks, Personal, Ideas for priority, Home, My Board).

### DataGrid List View Pattern

All 8 entity pages use a consistent pattern:
- Fluent UI `DataGrid` inside a `Card` wrapper
- Card: `padding: "0px"`, `overflow: "hidden"`, 1px neutral border
- No title block inside the page; the top bar shows the page name
- Status and priority as pills; other choice fields as plain pills
- Clickable name links opening the record in the side panel
- One action button per row: deactivate (archive box icon)
- **List/tile view toggle** in each page's toolbar switching between DataGrid (list) and 220px tile cards. View preference persisted to localStorage per page.

### Home

The home page (`/`) fetches all active action items once via `getActionItems()` and works out everything in the browser. The page is capped at 1120px wide, so the filter lines up with the lists. It has two tabs.

**Today** shows the date, a one-sentence headline, a task type filter, and up to four lists:

- **Overdue**: the date is before today
- **Next 7 days**: the date is today or within the six days after
- **Top priority**: top priority tasks not already listed
- **Waiting on others**: tasks with the status Pending comm. or On hold, not already listed

A task appears once, in the first list it fits. Completed tasks are left out. Each row has a Mark complete button, the name (opens the side panel), the account, the date, and status and priority pills that change the value in place. Changes show at once and are put back if the save fails.

**Insights** (`Insights.tsx`) holds the figures and charts, computed from all active tasks:

- **Figures**: Tasks, Complete, In progress, High or top priority
- **Status**: SVG ring with one segment per status and a legend
- **Priority**: Horizontal bar chart by priority level
- **Task type**: Horizontal bar chart for Work, Personal, and Learning
- **Tasks by account**: Horizontal bar chart showing the top 8 accounts

The bar charts use Recharts with `isAnimationActive={false}`; with animation on, the bars did not draw until a re-render. Status and priority keep their own colors; the type and account bars use the accent color.

### My Board Layout

The board page (`/board`) is a status board for action items. It fills the viewport height.

- **Toolbar**: a task type filter (Work, Personal, Learning, All), a "Show deactivated" switch, and a task count
- **Parking lot**: a collapsible bar spanning the full width above the columns, showing up to 5 parked records of any type as 208px-wide tiles. Tiles can be dragged to reorder them. The collapsed state is persisted to localStorage
- **Columns**: six, one per status, in workflow order (Pondering, In progress, Pending comm., On hold, Wrapping up, Complete). The grid is `repeat(6, minmax(168px, 1fr))`, so all six fit without sideways scrolling on a laptop. Each has a header (color dot + name + count) and its own scrolling card list
- **Cards**: name, date, account, a priority pill, and a "..." menu (Move to, Park, Deactivate). Cards are sorted by priority, then date
- **Drag-and-drop**: native HTML5. Dropping a card on another column changes its status: the card moves at once, the PATCH follows, and the card goes back if the PATCH fails. Dropping a card on the parking lot parks it (the bar opens if it was collapsed). The card name and the parked tile name are `Link as="span"` (role button, Enter opens), because a real `<button>` inside a draggable card blocks dragging in some browsers
- **Add task**: an inline box at the top of each column creates a task with that column's status, the filtered type, and today's date
- **Show deactivated**: loads `getActionItems(1)`. The cards are read-only: no drag, no menus, no Add task

Removed in the redesign: the Projects and Ideas columns, the quick-create chips and their dialogs, hand-ordering of cards within a column, hover tooltips on tiles, and the one-letter type and active/inactive toggles.

### Tile Colors (Removed)

Tiles used to show colored dot pickers on hover, backed by `src/utils/tileColors.ts` and `src/components/TileColorPicker.tsx`. On tasks and ideas a dot changed the Dataverse priority; on projects and parked items it only stored a color in localStorage. Both files are deleted. Priority is now changed through the priority pill, and tiles are not tinted.
