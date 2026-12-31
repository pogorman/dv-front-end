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
│   │          │        │ dataverse   │  │ Direct Line   │ │  │
│   │          │        │ Service.ts  │  │ + SSO token   │ │  │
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
- No secrets in source code (Direct Line secret is the sole `.env` variable)
- Client-side routing uses `HashRouter`, so there are no server-side routes to protect
- `/work/*` is anonymous at the portal; MSAL is the only sign-in for this app

### Copilot Agent Security

- Direct Line secret exchanged for short-lived conversation token immediately
- SSO token scoped to bot's custom API -- cannot access Dataverse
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

**Deactivation (soft delete):**
```json
PATCH /tdvsp_actionitems(guid)
{
  "statecode": 1
}
```

**Fetching inactive records (the "Show deactivated" switch on My Board):**
```
GET /tdvsp_actionitems?$filter=statecode eq 1&$select=...&$orderby=...
```
Service functions `getActionItems`, `getIdeas`, and `getProjects` accept an optional `statecode` parameter (0 for active, 1 for inactive; defaults to 0). Only My Board passes 1, and only for action items. Other pages calling these functions are unaffected due to the default.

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
| CopilotChat | `components/CopilotChat.tsx` | Floating AI chat widget (Copilot Studio) |
| NotesTimeline | `components/NotesTimeline.tsx` | Reusable notes with attachments |
| RecordPanelHost | `panels/RecordPanelHost.tsx` | Renders the panel for the open record; one panel file per record type sits beside it |
| RecordPanelContext | `context/RecordPanelContext.tsx` | The stack of open records, plus `notifyDataChanged` / `useDataChanged` |
| NotificationContext | `context/NotificationContext.tsx` | Toast notifications |
| ThemeContext | `context/ThemeContext.tsx` | Dark/light mode state + localStorage persistence |
| useLookups | `hooks/useLookups.ts` | Account, contact, and project lists for the panel dropdowns |
| taskMeta | `utils/taskMeta.ts` | The one definition of status, priority, and type names, colors, and order |
| dataverseService | `services/dataverseService.ts` | Centralized API layer |

### Record Side Panel

Every record opens in the same place: a drawer on the right, over whatever page is showing.

1. A page, a board card, a Home row, a parked tile, or the command bar calls `openRecord({ type, id })` from `useRecordPanel()`
2. `RecordPanelProvider` puts the record on a stack. `RecordPanelHost` renders the panel for the record on top: `TaskPanel`, `IdeaPanel`, `ProjectPanel`, `MeetingPanel`, `ImpactPanel`, `AccountPanel`, or `ContactPanel`
3. The panel loads its one record with a single-record read
4. Each field saves itself. A text or date field saves on blur or Enter; a dropdown saves when a value is picked. The field calls its `onSave`, which PATCHes only that field
5. `RecordPanel` counts the saves in flight and shows "Saving..." and then "Saved" in the header. If a save fails, the field puts the old value back and a toast names the field
6. After a save, the panel calls `notifyDataChanged(type)`. Every page, panel, and lookup list that subscribed with `useDataChanged([...])` reloads quietly, so the list behind the panel is never stale

Opening a record from inside another panel (a contact from an account, for example) pushes it on the stack and shows a Back button. A deactivated record (`statecode` 1) opens read-only with a warning and no Park or Deactivate button.

There is no view mode and edit mode, and no Save button. Creating a record is the exception: each page keeps a "New" dialog with Save and Cancel.

### Command Bar

`CommandBar` is one dialog for search, navigation, and quick create. Ctrl+K (Cmd+K on a Mac) or the "Search or create" box in the top bar opens it.

- On open it loads the seven record lists through the same service functions the pages use, so each list has the same 100-record cap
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
- Exported functions cover CRUD for all 7 entities + annotations + related records
- Each entity also has a single-record read (`getAccount`, `getCustomer`, `getActionItem`, `getImpact`, `getIdea`, `getMeetingSummary`, `getProject`) for the side panel
- Update functions accept `null` for a lookup's `@odata.bind` value, which clears the lookup
- Concurrent calls share one token request, so loading several lists at once does not open several token requests

---

## 7. Deployment Architecture

My Work has no deployment of its own. This repo holds the source. The private `og-portal` repo holds a copy of the compiled build in `public/work/` and publishes it with the rest of the portal.

```
dv-front-end                 og-portal                       Azure Static Web Apps
npm run build  -- copy -->   public/work/  -- push main -->  www.ohgeesolutions.com/work/
                                           (GitHub Actions)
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
| `"homepage": "/work"` | `package.json` | Scripts and styles are requested from the portal root and fail to load |
| `HashRouter` | `src/App.tsx` | Refreshing or opening a link to an inner page returns a 404 |
| `process.env.PUBLIC_URL` in image paths | `src/components/CopilotChat.tsx` | Chat images are requested from the portal root and fail to load |
| `window.location.origin + "/work/"` for both redirect URIs | `src/auth/msalConfig.ts` | Sign-in returns to the portal home page and loops |

The Entra app registration must list `https://www.ohgeesolutions.com/work/` and `http://localhost:3000/work/` as SPA redirect URIs.

### Build and Deploy

Run these in Git Bash from this repo, with `og-portal` checked out beside it on an up-to-date `main`. The Direct Line secret must be in `.env` before you build, because it is compiled into the bundle.

```bash
# 1. Build
npm run build                          # react-scripts -> ./build/

# 2. Remove files the portal must not receive
rm build/staticwebapp.config.json      # conflicts with the portal's own config
rm -rf build/bartel                    # the portal gets this page from another repo

# 3. Replace the portal's copy
rm -rf ../og-portal/public/work
cp -r build ../og-portal/public/work

# 4. Check the redirect URIs: this should print 2 lines
grep -oE 'window\.location\.origin\+"/work/"' ../og-portal/public/work/static/js/main.*.js

# 5. Publish
cd ../og-portal
git add public/work
git commit -m "feat(work): update My Work build"
git push origin main
```

To undo a release, revert that commit in `og-portal` and push.

### Environment Variables

| Variable | Purpose | Set At |
|----------|---------|--------|
| `REACT_APP_COPILOT_DIRECT_LINE_SECRET` | Direct Line secret for Copilot chat | `.env` file (build-time) |
| `PORT` | Dev server port (defaults to 3000) | `.env` file (dev-time) |

Azure Static Web Apps handles HTTPS enforcement, global CDN, and automatic SSL. Routes and response headers come from `og-portal`'s `staticwebapp.config.json`; the copy in this repo's `public/` folder is not used in production.

---

## 8. Copilot Studio Integration

### Architecture

```
CopilotChat Component
  1. User clicks rocket button
  2. Acquire SSO token (MSAL)
  3. Exchange DL secret -> conversation token
  4. Create Direct Line connection
  5. Create Web Chat store (SSO middleware)
  6. Send startConversation event
  7. Render Bot Framework Web Chat
  8. Reset button tears down connection and starts fresh
         │
         ▼
Bot Framework Direct Line
  Token endpoint: directline.botframework.com
         │
         ▼
Microsoft Copilot Studio Agent
  SSO: signin/tokenExchange invoke activity
  Greeting: startConversation event trigger
```

### SSO Token Exchange Flow

1. App acquires Azure AD token for the bot's custom scope
2. Bot sends `signin/tokenExchange` invoke activity
3. Web Chat store middleware intercepts and posts token back
4. Bot validates token and establishes authenticated context
5. No manual sign-in card or popup shown to the user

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
