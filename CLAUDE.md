# My Work

Internal business tool - React SPA that interfaces with Microsoft Dataverse via Web API.

**App Name:** My Work

## Tech Stack

- **React 19** with TypeScript
- **Vite 8** (`@vitejs/plugin-react`) builds the app and runs the dev server. Create React App (`react-scripts`) is gone; do not bring back `process.env.*` or `%PUBLIC_URL%`.
- **Vitest** with Testing Library and jsdom for tests. Test files sit beside the code as `*.test.ts` / `*.test.tsx`.
- **Fluent UI v9** (@fluentui/react-components) for UI components
- **MSAL** (@azure/msal-react) for Azure AD authentication
- **React Router v7** for navigation (`HashRouter`; see Azure Deployment before changing it)
- **Recharts** (`recharts@2.15.1`) — horizontal bar charts on the Insights tab of Home only (priority, task type, tasks by account). The status ring there is plain SVG.
- **No animation library.** `framer-motion` was removed in the December 2026 redesign; nothing in `src/` imports it. Do not add it back for entrance animations.
- **Dataverse Web API** for backend data
- **Font**: Inter everywhere (loaded via Google Fonts, set as both `fontFamilyBase` and `fontFamilyMonospace` in theme tokens)
- **Theme**: Custom `ogBrand` palette based on `#4a9eff` blue. Dark theme (`ogDarkTheme`) and light theme (`ogLightTheme`) with comprehensive token overrides in `App.tsx`. Design language: one accent colour (the brand blue), subtle 1px borders, 6–8px border-radius cards, neutral icons. Sidebar labels and the top bar page title stay lowercase; headings inside pages are sentence case in the base font (no monospace headers). Muted and secondary text colours are set for contrast, at least 4.5:1 on page, card and board-column backgrounds: dark `colorNeutralForeground2` `#a3a9b8`, `colorNeutralForeground3` `#8b92a5`, `colorNeutralForeground4` `#7f8698`; light `colorNeutralForeground3` `#5c6377`. Do not go back to dimmer greys.
- **No glass, no per-page colours.** The `--glass-*` CSS variables, `backdrop-filter` cards, per-page accent colours, coloured left borders and tinted tiles are gone. `src/index.css` now holds only the reset, the font and the scrollbar. Colour is kept for meaning: status and priority (see `src/utils/taskMeta.ts`), overdue dates (red) and the current page (blue).

## Project Structure

```
src/
├── auth/           # MSAL configuration (msalConfig.ts)
├── components/     # Shared components
│   ├── AppShell.tsx         # Sidebar nav (sectioned) + top bar (page title, "Search or create" box, theme switch); mounts toasts, the side panel and the command bar once
│   ├── CommandBar.tsx       # Ctrl+K / Cmd+K search-and-create dialog (find a record, go to a page, create a task or idea)
│   ├── ConfirmDeactivateDialog.tsx # Shared "Are you sure?" dialog for deactivating records
│   ├── CopilotChat.tsx      # The rocket button and the chat window's frame; loads CopilotChatBody the first time the rocket is used
│   ├── CopilotChatBody.tsx  # One conversation with the Copilot Studio agent (Bot Framework Web Chat). The only file that imports botframework-webchat
│   ├── DeactivatedNotice.tsx # The warning with a Restore button at the top of a deactivated record's panel
│   ├── LoadFailed.tsx       # LoadFailed ("couldn't be loaded", Try again) and RefreshFailed ("couldn't be refreshed", old rows stay)
│   ├── NotesTimeline.tsx    # Shared notes component with file attachments
│   ├── PanelActions.tsx     # Side panel header buttons: ParkButton, DeactivateButton
│   ├── Pill.tsx             # Pill, StatusPill, PriorityPill, and the menu versions StatusChoice / PriorityChoice
│   ├── RecordPanel.tsx      # The side panel (OverlayDrawer) and its self-saving fields: TextField, DateField, SelectField, ReadOnlyField, FieldRow, PanelSection
│   └── Segmented.tsx        # Labelled filter control (radio group), used for the task type filter on Home and My Board
├── public/images/  # Static images (og_logo_white.png for the chat header and bot avatar; banner-bg.png is no longer used)
├── context/        # React context providers
│   ├── ThemeContext.tsx        # Dark/light mode
│   ├── NotificationContext.tsx # Toast notifications
│   └── RecordPanelContext.tsx  # Which record is open in the side panel (a stack, for Back) + notifyDataChanged / useDataChanged
├── data/
│   ├── listCache.ts         # The shared lists: loaded once, shown at once on every later visit, refreshed quietly when stale or changed
│   └── records.ts           # One entry per record type (names, how to load, activate and deactivate) and its active / inactive lists
├── hooks/
│   ├── useList.ts           # useList(list): items, loading, failed, setItems, reload, from the shared list
│   ├── useRecord.ts         # useRecord(type, id): the record for a side panel, shown from the list at once, then refreshed
│   ├── useRecordState.ts    # restore(type, id) and announceDeactivated(type, id) (the toast with Undo)
│   ├── useMediaQuery.ts     # useMediaQuery(query) and NARROW_SCREEN (720px and under)
│   └── useLookups.ts        # useAccounts, useContacts, useProjects: the shared lists, for the panel dropdowns
├── pages/          # Route pages
│   ├── Dashboard.tsx        # Home (`/`): date, one-sentence headline, Today tab (Overdue, Next 7 days, Top priority, Waiting on others) and Insights tab
│   ├── Insights.tsx         # The Insights tab: four figures, status ring (SVG), priority / task type / tasks-by-account bars (Recharts)
│   ├── MyBoard.tsx          # Status board: six status columns of tasks, drag to change status, "Add task" per column, collapsible parking lot above
│   ├── Accounts.tsx         # List (DataGrid) + tile view toggle, search, "New Account" dialog; a name opens the account panel
│   ├── Contacts.tsx         # List + tile view toggle, search, "New Contact" dialog; a name opens the contact panel
│   ├── Tasks.tsx            # Action items: list + tile view toggle, search, Work/Personal/Learning/All filter, "New Task" dialog, status and priority menus in place
│   ├── Impacts.tsx          # List + tile view toggle, search, "New Impact" dialog (a blank date means today)
│   ├── Ideas.tsx            # List + tile view toggle, search, "New Idea" dialog (category, priority, account, project, contact), priority menu in place
│   ├── Projects.tsx         # List + tile view toggle, search, "New Project" dialog
│   ├── MeetingSummaries.tsx # List + tile view toggle, search, "New Meeting" dialog (account, project, 5000-character summary)
│   ├── Personal.tsx         # Personal tasks that are not complete: tile + list view toggle, search, "New Personal Task" dialog, status and priority menus in place
│   ├── Deactivated.tsx      # Deactivated (`/deactivated`): every deactivated record by kind, each with Restore
│   ├── Activities.tsx       # (ORPHANED — not routed) High-Value Activities CRUD, kept for potential future use
│   ├── About.tsx            # About this site info page
│   └── Login.tsx            # Unauthenticated login page
├── panels/         # One side panel per record type; every field saves on its own
│   ├── RecordPanelHost.tsx  # Shows the panel for the record on top of the stack; mounted once in AppShell
│   ├── panelTypes.ts        # PanelProps { id, onClose, onBack? }
│   ├── TaskPanel.tsx        # Name, status, priority, date, type, account, created, description, notes
│   ├── IdeaPanel.tsx        # Name, category, priority, account, contact, project, description, notes
│   ├── ProjectPanel.tsx     # Name, account, description, notes
│   ├── MeetingPanel.tsx     # Name, date, account, project, summary (5000 characters)
│   ├── ImpactPanel.tsx      # Name, date, account, description
│   ├── AccountPanel.tsx     # Wide panel: name, parent account, related contacts / tasks / ideas / impacts / meetings (each with Add), notes
│   └── ContactPanel.tsx     # First and last name, job title, account, email, phone, related ideas
├── services/       # dataverseService.ts (Dataverse Web API) and copilotService.ts (the chat's conversation token)
├── test/           # Test helpers: setup.ts, render.tsx (renderInApp), matchMedia.ts (mockScreen, resizeScreen)
├── types/          # TypeScript interfaces (index.ts)
└── utils/          # Helper functions (formatDate.ts, parkingLot.ts, taskMeta.ts, steadyConnection.ts, signInExchange.ts, localDateStamp.ts, safeNoteHtml.ts)
agent/
└── instructions.md # The Copilot Studio agent's instructions, word for word (see Copilot Studio Integration)
index.html          # The page Vite builds from (it moved here from public/)
vite.config.ts      # Build, dev server and test settings: base "/work/", port 3000, output to build/
docs/
├── README.md                # Documentation index
├── ARCHITECTURE.md          # System design, auth flow, data architecture, deployment
├── USER-GUIDE.md            # End-user guide
├── FAQ.md                   # Frequently asked questions
├── HOW-I-WAS-BUILT.md      # Build narrative with prompts, decisions, lessons
├── SOLUTION_DOCUMENT.md     # Comprehensive technical reference
├── SESSION-PROMPTS.md       # Reusable prompts from build sessions
└── pdf/                     # Generated PDFs (from scripts/)
scripts/
├── deploy-to-portal.ts              # npm run deploy:portal: test, build, check, copy into the portal repo
├── portal-build.ts                  # The checks a build must pass before it is copied, and what is left out of the copy
├── generate-architecture-pdf.py     # -> docs/pdf/architecture.pdf
├── generate-user-guide-pdf.py       # -> docs/pdf/user-guide.pdf
├── generate-faq-pdf.py              # -> docs/pdf/faq.pdf
└── generate-how-i-was-built-pdf.py  # -> docs/pdf/how-i-was-built.pdf
bruno/              # Bruno API collection (Dataverse Web API requests)
├── environments/   # Dataverse environment config (baseUrl, token, entity IDs)
├── Accounts/       # Account CRUD requests
├── Contacts/       # Contact CRUD requests
├── Action Items/   # Action Item CRUD requests (includes choice field docs)
├── Ideas/          # Idea CRUD requests (includes category docs)
├── Impacts/        # Impact CRUD requests
├── Projects/       # Project CRUD requests
├── Meeting Summaries/ # Meeting Summary CRUD requests
├── Annotations/    # Notes CRUD + file download requests
└── Related Records/   # By-account and by-contact queries
```

## Commands

```bash
npm start              # Dev server at localhost:3000/work/. The port is fixed: sign-in is only registered for 3000
npm run build          # Type-check, then production build into ./build
npm run preview        # Serve the production build at localhost:3000/work/
npm test               # Run the tests once
npm run test:watch     # Run the tests again on every change
npm run typecheck      # Type-check the app and the scripts
npm run deploy:portal  # Test, build, check, and copy the build into the portal repo (add "-- --push" to publish)
```

## Dataverse Entities

The app works with these Dataverse tables:

| App Concept | Dataverse Table | Key Fields |
|-------------|-----------------|------------|
| Accounts | `accounts` | accountid, name, parentaccountid (self-lookup) |
| Contacts | `contacts` | contactid, firstname, lastname, emailaddress1, telephone1, jobtitle, parentcustomerid (account lookup) |
| Action Items | `tdvsp_actionitems` | tdvsp_actionitemid, tdvsp_name, tdvsp_date, tdvsp_description (5000 chars), tdvsp_taskstatus (choice), tdvsp_priority (choice), tdvsp_tasktype (choice), tdvsp_Customer (account lookup), createdon |
| Impacts | `tdvsp_impacts` | tdvsp_impactid, tdvsp_name, tdvsp_date, tdvsp_description, tdvsp_Customer (account lookup) |
| Ideas | `tdvsp_ideas` | tdvsp_ideaid, tdvsp_name, tdvsp_description, tdvsp_category (choice), tdvsp_priority (choice), tdvsp_Account (account lookup), tdvsp_Contact (contact lookup), _tdvsp_project_value (project lookup GUID) |
| Projects | `tdvsp_projects` | tdvsp_projectid, tdvsp_name, tdvsp_description, tdvsp_Account (account lookup) |
| Meeting Summaries | `tdvsp_meetingsummaries` | tdvsp_meetingsummaryid, tdvsp_name, tdvsp_date, tdvsp_summary, tdvsp_Account (account lookup), _tdvsp_project_value (project lookup GUID) |
| High-Value Activities | `tdvsp_hvas` | tdvsp_hvaid, tdvsp_name, tdvsp_description, tdvsp_date, tdvsp_Customer (account lookup) — **orphaned**: API functions & type exist but page not routed |
| Annotations (Notes) | `annotations` | annotationid, subject, notetext, createdon, objectid (polymorphic lookup), filename, mimetype, documentbody (base64 file), isdocument |

Custom tables use the `tdvsp_` prefix (publisher prefix).

### Project Lookup Pattern (Ideas & Meeting Summaries)

The project lookup on Ideas and Meeting Summaries does **not** use `$expand`. Instead, queries fetch `_tdvsp_project_value` (the raw GUID) and the UI resolves the project name client-side from the already-loaded projects list. For create/update payloads, use `tdvsp_Project@odata.bind` (PascalCase P) with standard `@odata.bind` syntax: `"/tdvsp_projects(guid)"`. The table name in the path is all lowercase: `/tdvsp_Projects(guid)` is rejected, which is why creating an idea or a meeting with a project selected used to fail. To clear the project, send `"tdvsp_Project@odata.bind": null`.

### Idea Categories (Choice Field)

Values: 468510000 (Copilot Studio), 468510001 (Canvas Apps), 468510002 (Model-Driven Apps), 468510003 (Power Automate), 468510004 (Power Pages), 468510005 (Azure), 468510006 (AI General), 468510007 (App General), 468510008 (Other)

### Idea Priority (Choice Field)

Same values as Task Priority (shared choice column): 468510000 (Low), 468510001 (Eh), 468510002 (Top priority), 468510003 (High). Uses the same `taskPriorityOrder` for dropdown display order.

### Task Status (Choice Field)

Values: 468510000 (Recognized/Pondering), 468510001 (In Progress), 468510002 (Pending Communication), 468510003 (On Hold), 468510004 (Wrapping Up), 468510005 (Complete)

Those are the Dataverse labels (`taskStatusLabels`), used in the New dialogs and the side panel dropdowns. Pills, board columns and charts use the short names and colours in `src/utils/taskMeta.ts`: Pondering (gray), In progress (blue), Pending comm. (amber), On hold (purple), Wrapping up (cyan), Complete (green).

### Task Priority (Choice Field)

Values: 468510000 (Low... but on deck for sure), 468510001 (Eh... Get to it when you can), 468510002 (Top priority... no kidding!), 468510003 (High... next in line after top priority...)

**Dropdown display order** (controlled by `taskPriorityOrder` in `src/types/index.ts`): Low, Eh, High, Top Priority (ascending severity, top priority last). The pill menus list them the other way round, most urgent first.

Short names and colours (`src/utils/taskMeta.ts`): Low (gray), Eh (blue), High (amber), Top priority (red). `priorityRank` sorts lists most urgent first.

### Task Type (Choice Field)

Values: 468510000 (Personal), 468510001 (Work), 468510002 (Learning)

## Key Features

- **Sidebar Navigation** (188px expanded, 48px collapsed) - Collapsible with toggle button. All labels lowercase. Icons are neutral; the current page is blue. Organized into sections with subtle dividers:
  - overview: home (`/`, Home icon), my board (`/board`, Grid icon)
  - activity: tasks (CheckboxChecked), personal (Sparkle), ideas (LightbulbFilament), meetings (PeopleTeam)
  - core: accounts (Building), contacts (Person), projects (Briefcase)
  - capture: impacts (Flash)
  - deactivated (`/deactivated`, Archive icon) and about this site (Info icon), at the bottom
  - User area at bottom with avatar, name, Sign out button
  - **On a narrow screen** (720px and under, `NARROW_SCREEN`) the sidebar starts closed, and opening it lays it over the page with a dimmed backdrop instead of squeezing the page. It closes again when a page is chosen, the backdrop is tapped, or Escape is pressed. Resizing across 720px closes or opens it.
  - **Keyboard** - "Skip to content" is the first Tab stop (it moves focus to `<main>` itself, because the router owns the `#` part of the address). The open/close button is named "Open navigation" / "Close navigation", and the current page's button has `aria-current="page"`.
- **Top Bar** - The page title as plain lowercase text (`pageTitles` in `AppShell.tsx`; no icon and no accent colour), the "Search or create" box (opens the command bar and shows `Ctrl K`, or `⌘K` on a Mac), and the theme switch.
- **Shell-level pieces** - `AppShell.tsx` mounts `NotificationProvider` (toasts), `RecordPanelProvider` + `RecordPanelHost` (the side panel), `CommandBar` and `CopilotChat` once, around every page. Pages leave 84px of space at the bottom so the last row can scroll clear of the floating chat button.
- **Home** (`/`, `Dashboard.tsx`) - Opens on what needs attention next. Reads the shared task list (`useList(lists.tasks)`) and works everything out client-side. The whole page (headline, tabs, filter, lists, Insights) is capped at 1120px wide, so the filter lines up with the lists. Layout:
  1. **date and headline** - Today's date and one sentence from `headlineFor()`, such as "2 overdue, 3 due in the next 7 days."
  2. **tabs** - **Today** and **Insights** (Fluent `TabList`). Today has a task type filter (`Segmented`: All, Work, Personal, Learning; remembered in `og-home-type-filter`, default All).
  3. **today lists** - Up to four lists, each with a count: Overdue (date before today), Next 7 days (today through six days ahead, `DAYS_AHEAD = 7`), Top priority, Waiting on others (status Pending comm. or On hold, `WAITING_STATUSES`). A task shows once, in the first list it fits. Completed tasks never show. A list with nothing in it is left out.
  4. **rows** - Mark complete button, name (opens the task in the side panel), account, date ("Today", "Tomorrow", "Yesterday", a weekday, or the date; red in Overdue), and `StatusChoice` / `PriorityChoice` pills that change the value in place.
  5. **messages** - "Add your first task" or "No <type> tasks yet" (with a New task button), "You're clear" (with Open My board), and "The tasks couldn't be loaded" with Try again.
  6. **insights** (`Insights.tsx`) - Holds what used to be the whole dashboard, and counts all active tasks whatever the Today filter says. Four figures (Tasks, Complete, In progress, High or top priority), a Status ring (plain SVG, radius 40, strokeWidth 11, coloured by `statusColors`, legend beside it), and Recharts horizontal `BarChart`s for Priority, Task type and Tasks by account (top 8; tasks with no account count as "No account"). The bars set `isAnimationActive={false}`: with animation on, they did not draw until a re-render. Status and priority keep their own colours; type and account bars use the one accent colour.
- **My Board** (`/board`, `MyBoard.tsx`) - A status board. It shows tasks only, and fills the page height (`height: calc(100% + 68px)`, `marginBottom: -68px`). Layout:
  1. **toolbar** - Task type filter (`Segmented`: Work, Personal, Learning, All; remembered in `og-board-type-filter`, default Work), a "Show deactivated" switch (shows `records.task.inactive`; deactivated tasks are read-only, with no drag, no menus and no Add task, but each card has a Restore button), and a task count.
  2. **parking lot** - Collapsible bar above the columns. See Parking Lot below.
  3. **six columns** - One per status, in `taskStatusOrder`: Pondering, In progress, Pending comm., On hold, Wrapping up, Complete. The grid is `repeat(6, minmax(168px, 1fr))`, so all six fit without sideways scrolling on a laptop. Each header has a colour dot, the name and a count; each column scrolls on its own. A task with no status sits in Pondering. Cards sort by priority (`priorityRank`, top first), then date.
  4. **cards** - Name (two-line clamp, opens the task in the side panel), date (red when overdue) and account, a `PriorityChoice` pill, and a "..." menu with Move to (any other status), Park / Remove from parking lot, and Deactivate (asks first).
  5. **drag-and-drop** - Native HTML5 (`drag` state is `{ kind: "task", id }` or `{ kind: "parked", index }`). The card name and the parked tile name are `Link as="span"` (role button, Enter opens), because a real `<button>` inside a draggable card blocks dragging in some browsers. Dropping a card on another column changes its status: it shows at once, saves, and goes back with an error toast if the save fails. Dropping a card on the parking lot parks it.
  6. **add task** - "Add task" at the top of each column. Type a name and press Enter (Escape cancels). The task gets that column's status, the filtered type (Work when the filter is All) and today's date.
  - **removed from the board** - The Projects and Ideas columns (they have their own pages), the quick-create chips and their dialogs, hand-ordering of cards within a column (the `og-dash-*-order` keys are no longer used), hover tooltips on tiles, the one-letter `w p l a` and `A I` toggles, the car and trash icons, glass styling and entrance animations.
- **Record Side Panel** - Clicking a record name anywhere (the seven record pages, Personal, Home, My Board, the parking lot, the command bar, a related list inside another panel) calls `openRecord({ type, id })` and opens the record in a drawer on the right. Fields save on their own; there is no Edit, Save or Cancel. See Side Panel Pattern under Coding Conventions.
- **Account Panel** - The wide panel (`wide`). Name and Parent account, then the related lists in two stacks: Contacts and Tasks | Ideas, Impacts and Meetings. Each list has a count and an Add button that opens a small "Add ... to <account>" dialog. Clicking a row opens that record in the panel, with a Back button to return. Notes come last.
- **Contact Panel** - First name, Last name, Job title, Account, Email, Phone, then Related ideas (each opens the idea).
- **Parent Account** - Accounts can have a parent account, set in the New Account dialog or in the account panel, where it can also be cleared (None).
- **Command Bar** (`CommandBar.tsx`) - One search-and-create dialog. Open it with Ctrl+K (Cmd+K on a Mac) or the "Search or create" box in the top bar. With nothing typed it lists Create (New task, New personal task, New learning task, New idea, New meeting, New project, New account, New contact, New impact: each navigates to that page with `?new=true`) and Go to (the eleven pages). Typing finds records of all seven kinds by name (from the shared lists, so results show at once when a list has already been loaded; up to 8 results, `MAX_RECORDS`, names that start with the text first) and opens the chosen one in the side panel. It also offers `Create task "<text>"`, `Create personal task "<text>"` and `Create idea "<text>"`, which create the record straight away (a task is dated today, status Pondering) and open it. Up and Down move, Enter chooses, Esc closes. It replaces the quick-create chips of the old dashboard and the old board.
- **Dark/Light Theme** - Switch in the top bar, persisted to localStorage (`og-central-theme`), respects system preference on first visit. Uses ThemeContext provider wrapping the app.
- **About this site** - Simple info page showing platform, backend, authentication, UI framework, and domain.
- **Auto-open from the URL** - All seven record pages and Personal support `?new=true` to open the New dialog (Tasks also accepts `&type=work` or `&type=learning` with it, which pre-selects the task type and switches the filter to match) and `?view=<id>` to open that record in the side panel. Each page clears the parameter once it has acted on it.
- **Notes Timeline** - Shared `NotesTimeline` component, shown in the Task, Idea, Project and Account panels. The panel's `PanelSection` draws the only "Notes" heading; the component has no heading or count badge of its own, and the note date is in the base font. Features:
  - Add notes with optional file attachments (stored as base64 in Dataverse)
  - Download attached files
  - Delete notes (actual deletion, not deactivation)
  - A failed load follows the Failed Load Pattern: "The notes couldn't be loaded" with Try again, or, with earlier notes still showing, "couldn't be refreshed" above them. It never shows "No notes yet" for a load that failed. A failed download raises a toast, and so does a file that comes back with no content
  - `readOnly` (passed as `readOnly={inactive}` by the four panels): a deactivated record's notes can be read and downloaded, but there is no box for a new note and no Delete
  - Note text can be formatted (HTML), so it goes through `safeNoteHtml()` before it is shown: paragraphs, lists, tables, bold, italic and web links are kept; scripts, images, frames, forms, styles and anything that runs on a click are removed. Never put `note.notetext` on the page without it
- **Parking Lot** - A short list of records to come back to, shown on My Board above the columns. It holds up to five records of any kind (`MAX_PARKED_ITEMS` in `parkingLot.ts`). Three ways to fill it: the Park button in any record's side panel (`ParkButton`, which reads Unpark when the record is parked), Park in a board card's "..." menu, or dragging a card onto the bar. Each tile shows the name and the kind of record; click the name to open the record, drag tiles to reorder them (`reorderParkedItems()`), click X to remove one. The header shows "n of 5" and collapses the bar; the state is persisted to localStorage (`og-board-parking-collapsed`) and the bar opens by itself when a card is dragged over it. `parkingLot.ts` stores `ParkedItemRef { id, name, entityType, route }` in localStorage (`og-central-parking-lot`). Entity types: actionitem, idea, account, contact, project, impact, summary. Deactivating a record also unparks it.
- **Copilot Chat** - Floating rocket icon button (bottom-right, inline SVG rocket, no background/border) opens a chat window connected to the Copilot Studio agent. The rocket is the only place that still uses the rocket icon; the favicon, sidebar brand icon, and login page use a checkmark-in-circle. `CopilotChat.tsx` is the button and the window's frame; `CopilotChatBody.tsx` holds Bot Framework Web Chat and is downloaded only when the rocket is first used (hovering or focusing the rocket starts the download early). There is no secret in the app: see Copilot Studio Integration below. The window is at most 400 by 600 and shrinks to fit a phone. Closing it hides it and keeps the conversation; the clear button (`ArrowReset24Regular`) starts a new one. Bot avatar uses the O'G logo (`${import.meta.env.BASE_URL}images/og_logo_white.png`).
- **Deactivated** (`/deactivated`, `Deactivated.tsx`) - Every deactivated record, grouped by kind with a count. A name opens the record in the side panel (read-only, with a Restore button at the top); Restore on a row brings it back without opening it. Shows "Nothing is deactivated" when there is nothing to list.
- **Toast Notifications** - Creates, deactivations, Mark complete, parking from a panel, and every failed save show toast notifications (top-right). Uses `NotificationContext` with Fluent UI `Toaster`, mounted once in `AppShell`. Success toasts auto-dismiss after 3s, errors after 5s. A toast can carry one action (`notify(title, body, intent, { label, onClick })`); it then stays for 8s and pauses while the pointer is on it. "<Kind> deactivated" uses this for **Undo**. A field saved in the side panel shows "Saving…" then "Saved" in the panel header instead of a toast; only a failed save raises one.
- **Personal Page** - Dedicated page (`Personal.tsx`) for personal action items that are not complete. Search box, list/tile view toggle (`TextBulletListLtr20Regular` / `Grid20Regular` icons) and a New Personal Task dialog (type preset to Personal, date required, supports `?new=true`). Tile view shows name, date, account and the priority and status pills; list view is a DataGrid with sortable columns (date, name, status, priority, account, actions). View preference persisted to `localStorage("og-personal-view-mode")`, defaults to tiles. Setting a task to Complete removes it from the page and says so in a toast. Accessed via sidebar under activity section.
- **Tasks Filter** - Tasks page includes a Work/Personal/Learning/All filter dropdown (defaults to Work) to filter action items by task type.
- **List/Tile View Toggle** (all record pages + Personal) - Every record page has a list/tile view toggle in the toolbar (`TextBulletListLtr20Regular` / `Grid20Regular` icons). List view is the DataGrid. Tile view shows 220px cards with record-specific details (name + relevant pills/fields); clicking anywhere on a tile opens the record. Tiles are one neutral colour: no tints and no colour dots. Tile styles: `tileGrid`, `tile`, `tileName`, `tileMeta`, `viewToggle`. View preference persisted to localStorage per page, all defaulting to `"list"`. Keys: `og-tasks-view-mode`, `og-ideas-view-mode`, `og-projects-view-mode`, `og-contacts-view-mode`, `og-impacts-view-mode`, `og-accounts-view-mode`, `og-summaries-view-mode`, `og-personal-view-mode` (Personal defaults to `"tiles"`).
- **Status and Priority Pills** (`Pill.tsx`) - Status and priority show as small pills: a coloured dot and the name. Only High and Top priority get a tinted background, so they are the ones that catch the eye. On Tasks, Personal, Ideas (priority only), Home and My Board the pills are menus (`StatusChoice`, `PriorityChoice`) that change the value without opening the record. A value is never shown by colour alone. Colours: status Pondering gray, In progress blue, Pending comm. amber, On hold purple, Wrapping up cyan, Complete green; priority Low gray, Eh blue, High amber, Top priority red. On hold and Wrapping up changed colour in the redesign so that neighbours can be told apart, including by colour-blind readers.
- **Removed in the redesign** - `src/components/TileColorPicker.tsx` and `src/utils/tileColors.ts` are deleted (no colour dots, no tinted tiles), and so is the `.tile-color-picker` CSS rule. These localStorage keys are no longer read or written: `og-tile-colors`, `og-dash-work-order`, `og-dash-personal-order`, `og-dash-learning-order`, `og-dash-all-order`, `og-dash-project-order`, `og-dash-idea-order`.

## Coding Conventions

- **Keep it simple** - minimal abstractions, straightforward code
- Use functional components with hooks
- Fluent UI components for all UI elements (DataGrid for tables, Dialog for New forms and confirmations, OverlayDrawer for the record panel, Dropdown for lookups, Card for layouts)
- **List View Convention** (seven record pages + Personal): Each page uses a `Card` with `padding: "0px"`, `overflow: "hidden"` and a 1px neutral border, wrapping a sortable Fluent UI `DataGrid` with `columnSizes` flex layout. There is no in-page title block (the top bar has the title) and no coloured left border. The name column is a `Link as="button"` (`nameLink` style) that opens the side panel. Tasks and Personal render status and priority as `StatusChoice` / `PriorityChoice`; Ideas renders priority as `PriorityChoice`; other values are a plain `Pill` or text. The actions column has one button: Deactivate, an archive-box icon (`Archive20Regular`) with a "Deactivate" tooltip. There is no pencil Edit button.
- **Status, priority and type names and colours live in one file**, `src/utils/taskMeta.ts`: `statusShortLabels`, `statusColors`, `priorityShortLabels`, `priorityColors`, `priorityRank`, `typeColors`, `taskStatusOrder`, `taskTypeFilters`, `matchesTypeFilter`, and the named values (`COMPLETE_STATUS`, `DEFAULT_STATUS`, `WAITING_STATUSES`, `TOP_PRIORITY`, `HIGH_PRIORITY`, `WORK_TYPE`, ...). Never define them again in a page: separate copies are how one page came to say "Eh" where another said "Medium", and "Recognized" where another said "Pondering".
- TypeScript interfaces and shared constants in `src/types/index.ts` (includes `taskPriorityOrder` for dropdown display order, and the full Dataverse labels `taskStatusLabels`, `taskPriorityLabels`, `taskTypeLabels`)
- API calls go through `dataverseService.ts` using a shared `apiRequest` helper. Lists come from `getAccounts`, `getActionItems`, ... (each takes `statecode` 0 or 1, default 0). They read every page of results through `listRequest`, which follows `@odata.nextLink` 500 rows at a time: there is no `$top` cap. `apiRequest` refuses any full URL that is not under the Dataverse base URL, so the sign-in token is never sent anywhere else. A single record for the side panel comes from `getAccount`, `getCustomer`, `getActionItem`, `getImpact`, `getIdea`, `getMeetingSummary` or `getProject`, which select the same columns plus `statecode`.
- **Token deduplication** in `dataverseService.ts` — concurrent API calls share a single `acquireTokenSilent` promise to prevent MSAL `block_iframe_reload` errors. The in-flight promise is cached and cleared on resolve/reject.
- Dataverse lookups use `@odata.bind` syntax for setting relationships (e.g., `"parentcustomerid_account@odata.bind": "/accounts(guid)"`). To clear a lookup, send `"<name>@odata.bind": null`. The table name in the path is lowercase (`/tdvsp_projects(guid)`).
- Dataverse lookup values are read via `_fieldname_value` properties; project lookups on Ideas and Meeting Summaries use client-side resolution from the projects list (no `$expand`)
- **Dates** (`src/utils/formatDate.ts`): task and impact dates are date-only columns, which Dataverse returns as midnight UTC. Always read them with `parseDate()` (or `formatDate()`), never `new Date(value)`, or US time zones show the day before. `isOverdue(date, status)` means the date is before today and the task is not Complete. When writing "today", use `new Date().toLocaleDateString("en-CA")` (the local day as `YYYY-MM-DD`). A New Task or New Impact saved with no date is dated today, and so are Add Task and Add Impact in the account panel; only the New Personal Task form insists on a date.
- **Side Panel Pattern** (all seven record types; replaces the old view dialogs with `isEditing` / `openEdit` / `handleSaveEdit`): A page never renders its own view or edit dialog. It calls `openRecord({ type, id })` from `useRecordPanel()`; `RecordPanelHost` then renders the matching panel from `src/panels/`. A panel gets its record from `useRecord(type, id)`, which shows the row already in the shared list at once and then refreshes it with the single-record read (so a panel never opens on a spinner for a record the app has already listed). It builds its form from `RecordPanel`, `TextField`, `DateField`, `SelectField`, `ReadOnlyField`, `FieldRow` and `PanelSection`. Each field gets an `onSave` that PATCHes just that field through a small `save(changes, shown)` helper: update Dataverse, update the panel's copy, `notifyDataChanged(type)`. Text and date fields save on blur or Enter; Escape puts back what was there; a dropdown saves on pick. `RecordPanel` counts saves in flight and shows "Saving…" then "Saved" in the header; if `onSave` throws, the field puts the old value back and a toast says so. A `required` field (the name; the date on tasks and impacts; the last name on contacts) cannot be emptied. Lookups pass `clearable` to add a None choice. Header actions are `ParkButton` and `DeactivateButton` from `PanelActions.tsx`, plus Back (when `onBack` is set because the panel was opened from another record) and Close. A record with `statecode === 1` opens with every field `readOnly`, a warning `MessageBar`, no Park or Deactivate, and read-only notes. The separate "New ..." dialog on each page is unchanged and is still how a record is created with all its fields (`handleSaveNew`, with `buildPayload` where the page has one).
- **Shared List Pattern** (`src/data/listCache.ts`, `src/data/records.ts`, `useList`): a page never loads its own list. It calls `useList(lists.tasks)` (or `records.task.inactive` for the deactivated ones) and gets `{ items, loading, failed, setItems, reload }`. A list is loaded once and kept for the session. Going back to a page shows it at once with no spinner; if it is older than 30 seconds (`FRESH_MS`) it is refreshed quietly behind what is showing. `loading` is true only the first time, before anything has been loaded. Do not add `useEffect` loaders, `useState` copies of a list, or a `$top` to a page.
- **Failed Load Pattern**: a failed load never looks like an empty list. With nothing to show, render `<LoadFailed what="tasks" onRetry={reload} />`; with earlier rows still on screen, keep them and render `<RefreshFailed what="tasks" onRetry={reload} />` above them. The check is `failed && items.length === 0` for the first and `failed && items.length > 0` for the second.
- **Data Changed Pattern** (`RecordPanelContext.tsx`): after any create, update, deactivate or restore, call `notifyDataChanged(topic)`, where the topic is a record type (`"task"`, `"idea"`, `"project"`, `"meeting"`, `"impact"`, `"account"`, `"contact"`) or `"parking"`. The shared lists listen: every list that shows that kind of record (its own list, plus lists that show its name, per `alsoShows` in `records.ts`) is refreshed quietly, and an answer that was already on its way when the change happened is thrown away. That is how a list behind the open panel stays current, and a page does not call a reload after saving. `useDataChanged([topics], fn)` is still there for anything else that needs to react (the parking lot uses it).
- **Change-in-place Pattern** (status and priority pills on Tasks, Personal, Ideas, Home, My Board; drag-and-drop on My Board): `changeField` updates local state first, then saves; if the save fails it puts the old record back and shows a "Couldn't update ..." toast.
- **Deactivate Pattern** (all record pages, the side panels, My Board): Records are deactivated (`statecode: 1`) instead of hard-deleted. All list queries include `statecode eq 0` to show only active records (unless "Show deactivated" is on, on My Board). Annotations (notes) still use actual deletion. Service functions are named `deactivateXxx` (e.g., `deactivateActionItem`, `deactivateAccount`, `deactivateProject`). Page handlers are named `handleDeactivate`. Deactivation always asks first, through the shared `ConfirmDeactivateDialog`: list pages and My Board set `deactivateTarget`; panels use `DeactivateButton`. After deactivating, call `announceDeactivated(type, id)` from `useRecordState()` instead of a plain toast: it shows "<Kind> deactivated" with **Undo**.
- **Restore Pattern**: a deactivated record is brought back with `activateXxx` (PATCH `statecode: 0`), always through `restore(type, id)` from `useRecordState()`, which also tells the lists and shows "<Kind> restored". Three places offer it: Undo on the toast, the `DeactivatedNotice` at the top of a deactivated record's panel, and the Deactivated page (plus Restore on a My Board card when "Show deactivated" is on).
- **Tests**: `npm test`. Write the test first and watch it fail. Render components with `renderInApp()` from `src/test/render.tsx` (theme, router, toasts and the panel provider). Call `resetLists()` from `listCache.ts` before a test that touches the shared lists, and `mockScreen(isNarrow)` from `src/test/matchMedia.ts` before rendering anything that asks about screen width (jsdom has no `matchMedia`). Mock `./CopilotChatBody` rather than loading Web Chat in a test. Four things about the test DOM (jsdom) that cost time: a Fluent `MessageBar` needs a `ResizeObserver`, so give `document.defaultView` a stand-in before rendering a deactivated record's panel; the card names on the board and the tile names in the parking lot have the role `button`, not `link`; a date box has no `textbox` role, so `getAllByRole("textbox")` leaves the date fields out; and a dialog or drawer that opens straight after another one (a dialog over the side panel, a panel reopened after Back, a form reopened after Cancel) can be left marked `aria-hidden`, because the test clicks faster than Fluent's deferred focus handling runs. Which of the two is hidden depends on how busy the machine is, so a test that relies on it passes on a quiet machine and fails on a busy one. It is the test's speed, not the app: in a browser (checked 1 January 2027, with the Deactivate question over the panel, and with a New dialog left open by a failed save and its toast showing) the dialog on top was not hidden. `panels.test.tsx` therefore sets `configure({ defaultHidden: true })` and finds a dialog or drawer with `findModal(name)`, by its label or title; do the same in any new test with a dialog over the panel. Elsewhere, check that a dialog has closed by its title text (`queryByText`) or with `queryByRole("dialog", { hidden: true })` and no name: `queryByRole("dialog", { name })` finds nothing for a hidden dialog whether it has closed or not, and the check passes either way. A test written for code that already exists passes the first time, which proves nothing: break the line it is meant to guard and see it fail.
- **Save Progress Pattern** (New dialogs, Add dialogs in the account panel, deactivate): handlers use `saving` state: `setSaving(true)` at start, `setSaving(false)` in `finally` block. Save/Deactivate buttons show `disabled={saving}` with `<Spinner size="tiny" /> Saving...` content while in progress. Prevents double-submissions and provides visual feedback. Save also stays off until each required text has something other than spaces in it: check `value.trim()`, never the value as typed. The name that is sent is trimmed as well (`tdvsp_name: formData.tdvsp_name.trim()` in the payload), and so is every text box of a contact (first and last name, email, phone, job title), so spaces typed before or after them never reach Dataverse. Combined with `notify()` toast calls for success/error. Side panel fields do not use this; they report through the panel header (see Side Panel Pattern).
- **View Toggle Pattern** (all record pages + Personal): Every record page has a list/tile view toggle using `localStorage` to persist the user's preference. Keys: `og-tasks-view-mode`, `og-ideas-view-mode`, `og-projects-view-mode`, `og-contacts-view-mode`, `og-impacts-view-mode`, `og-accounts-view-mode`, `og-summaries-view-mode`, `og-personal-view-mode`. All default to `"list"` except Personal which defaults to `"tiles"`. Toggle icons: `TextBulletListLtr20Regular` for list, `Grid20Regular` for tiles. Tile styles: `tileGrid`, `tile`, `tileName`, `tileMeta`, `viewToggle`.
- **Look**: one accent colour. Do not add per-page accent colours, coloured borders, glass effects, tinted tiles or entrance animations. Use `Pill` for a labelled value and `Segmented` for a short labelled filter. No text is smaller than 12px.

## Authentication Flow

1. App wraps in `MsalProvider`
2. Unauthenticated users see Login page
3. On login, MSAL acquires token for Dataverse scope
4. `TokenProviderSetup` component gates children until token provider is ready
5. Token provider is set in dataverseService for all API calls

## Copilot Studio Integration

The app includes a floating chat widget (rocket icon button, bottom-right) connected to a Copilot Studio agent via Direct Line. The Copilot floating button is the only remaining use of the rocket SVG icon in the app; the favicon, sidebar brand icon, and login page all use a checkmark-in-circle icon.

**There is no secret in this app, and there must never be one.** Until December 2026 a Direct Line secret was compiled into the bundle, where anyone could read it. The chat now asks the agent's own token endpoint for a short-lived conversation token. `scripts/portal-build.ts` stops a deploy if a secret exchange (`directline/tokens/generate`) ever shows up in the build again.

**Configuration** (`copilotConfig` in `src/auth/msalConfig.ts`):
- Token endpoint: the agent's "Token Endpoint" from Copilot Studio (Channels). It is not a secret. `VITE_COPILOT_TOKEN_ENDPOINT` overrides it, to point a build at another agent.
- SSO scope: `api://3c6a1f01-09c5-49c7-8be7-48c33e177432/mcs-read-scope`
- Floating button: inline SVG rocket (no background/border) — only place the rocket icon is still used
- Bot avatar & chat header icon: `${import.meta.env.BASE_URL}images/og_logo_white.png`

**The agent** is `my agent` (schema name `auto_agent_s82bp`; it was named `o'g` until 1 January 2027) in the `og-dv` environment. It has one tool, the Microsoft Dataverse MCP Server, and no knowledge sources. Its instructions are kept in `agent/instructions.md`, word for word what is in Copilot Studio (the agent > Overview > Instructions). They tell it which tables My Work uses: a "task" is a row in `tdvsp_actionitem`, not in Dataverse's built-in `task` table. Without them it answered "no tasks" to "What tasks do I have?" (found and fixed 31 December 2026: it searched for "tasks", found the built-in table, and read that). Change the file and the agent together, publish the agent, and ask it the question again. Another agent in the same environment, Compass, also describes itself as the My Work assistant; this app does not use it.

**Three things about the agent that are easy to get wrong** (each cost a wrong turn on 31 December 2026):

- **"Use general knowledge" must stay on** (Copilot Studio: Settings > Generative AI; `useModelKnowledge` in the agent's configuration). With it off, Copilot Studio throws away every reply that does not come straight from a Dataverse lookup: a question back to the user ("What's the name of the task?"), or a follow-up the agent can answer from the conversation ("Which one should I do first?"). The user gets "I'm sorry, I'm not sure how to help with that" instead, and after three of those the untouched Escalate message. It was off until that date. The instructions keep the agent to the user's work, so turning it on did not make it a general chatbot: asked for the capital of France, it says it only helps with My Work.
- **What day it is.** The agent knows only the UTC date, which on a US evening is already tomorrow. The time zone the chat sends with each message does not reach it (`Conversation.LocalTimeZone` reads UTC). So the chat puts the user's own date on every message it sends (`channelData.localDate`, from `src/utils/localDateStamp.ts`), and one line of the instructions reads it: `{Text(System.Activity.ChannelData.localDate)}`. A message with no date on it makes the agent fall back to the UTC date.
- **Braces in the instructions are formulas.** Copilot Studio works out anything between `{` and `}` before the agent reads it. That is how the date line works; keep braces out of the instructions otherwise.

After any change to the agent, ask a second and a third question in the same conversation. Every fault found that day was invisible in the first answer.

**The model was changed on 1 January 2027.** The owner moved the agent off Claude Sonnet 4.6 (its definition now reads `modelNameHint: GPT6Chat`), renamed it from `o'g` to `my agent`, changed the first line of its instructions to match, and published. Checked afterwards in the live chat, in one conversation, against three test tasks: open tasks with the right dates and the right one called overdue, "Which one should I do first?", "Add a task" (it asked for a name, asked before creating, and the record was in Dataverse only after "Yes"), and the capital of France (declined). Sign-in, "Use general knowledge" and the tool's end-user credentials were all as before. Two things came out different and were fixed the same day, then checked with the same conversation. The greeting read "Hello, I'm my agent", because the Conversation Start topic used the agent's name; it now says "Hello, I'm your My Work assistant. How can I help?". And the new model wrote longer answers, with a coloured dot in front of each task and advice after the list that nobody asked for; three lines under How to answer in the instructions now keep it short (answer only what was asked, plain text, confirm a change in one sentence).

**What protects the agent** (two settings in Copilot Studio, turned on and checked on 31 December 2026):

- **Sign-in is always required** (Settings > Security > Authentication: "Authenticate manually", Entra ID, "Require users to sign in"). A caller that has not signed in gets the agent's sign-in card and no data, whatever it asks. Only accounts in the app's own tenant can sign in, because the app registration is single-tenant.
- **The Dataverse tool uses the signed-in user's credentials**, not the maker's (the tool's "Credentials to use" is "End user credentials"; in its YAML, `mode: Invoker`). Through the agent a person can read and change only what they can already read and change in Dataverse.
- **The chat signs the user in without showing anything.** The agent opens every conversation with a sign-in card. `CopilotChatBody` answers it with the Entra token the user already has (`src/utils/signInExchange.ts`) and keeps the card off the screen. If the agent does not take the token, the card is shown, so the user can still sign in by hand. The agent's Sign in topic no longer says "I'll need you to sign in" first: with a silent sign-in that message was the only thing the user saw of it.
- **Each user connects once.** The first question a person ever asks gets "Let's get you connected first" with an Open connection manager link. That page, in Copilot Studio, shows Microsoft Dataverse as connected, and the answer then arrives in the chat (Retry asks again if it does not). It does not come back in later conversations.

Until that date neither setting was on: sign-in was "as needed", which was never, and the tool ran on the maker's connection, a System Administrator. A script with no sign-in read tasks, created one and deactivated one, and the token endpoint's address is in this public repo. The same script now gets the sign-in card and nothing else. The instructions also tell the agent not to delete records or touch tables, but instructions are not a control; the two settings are. If Web channel security ("Require secured access") is ever turned on in Copilot Studio, the token endpoint stops working and the chat needs a server-side token exchange instead.

**Azure AD App Registration Requirements:**
- Exposed API scope: `api://3c6a1f01-09c5-49c7-8be7-48c33e177432/mcs-read-scope`
- Redirect URI (Web): `https://token.botframework.com/.auth/web/redirect`
- Power Platform API permission (`https://api.powerplatform.com/.default`)

Microsoft's guidance is two registrations, one for the agent's sign-in and one for the page that hosts the chat. This app uses one for both, and the silent sign-in works with it.

**How it works:**
1. User clicks rocket icon button (bottom-right corner). `CopilotChat.tsx` downloads `CopilotChatBody.tsx` (and Web Chat with it) if it has not already
2. `CopilotChatBody` acquires an SSO token via MSAL for the bot's custom scope
3. `fetchDirectLineToken()` in `copilotService.ts` gets a conversation token from the agent's token endpoint (a plain GET, no secret, no sign-in token)
4. Creates the Direct Line connection and a Web Chat store with middleware that answers the agent's sign-in card with the SSO token (a `signin/tokenExchange` invoke) and hides the card, and that adds the user's own date to every message sent (`channelData.localDate`)
5. Sends `startConversation` event once connected to trigger bot greeting
6. Renders Bot Framework Web Chat with a stand-in for the connection (`steadyConnection`)

**If the chat can't be loaded:** `ChatGuard` in `CopilotChat.tsx` (an error boundary) keeps the failure inside the chat window: "The assistant couldn't be loaded", with a Reload My Work button. The usual cause is a new version being published while the page is open, so the chat file the page asks for is no longer there. Without the guard, that failed download blanks the whole app. Keep anything that is loaded on demand inside a guard like it.

**Why `steadyConnection`:** Web Chat stops listening and ends its connection whenever it unmounts. In development React mounts every new component twice (StrictMode), and that first unmount lands mid-connect, which used to leave the chat stuck on "Taking longer than usual to connect". The stand-in opens the real connection once, ignores Web Chat's request to end it, and `CopilotChatBody`'s effect ends it when the conversation is really over. Keep the connection inside that effect.

## Where Things Stand

As of 31 December 2026:

- **Live.** The redesign (Home with Today and Insights, the status board, the side panel, Ctrl+K, the calmer look) and the bug fixes that went before it are deployed at the live URL. Phase 16 in [docs/HOW-I-WAS-BUILT.md](docs/HOW-I-WAS-BUILT.md) has the full account.
- **Data.** The seeded demo records were deleted from Dataverse on purpose, so the app opens on its empty first-run state. One portal contact remains in `contacts`.
- **The last four review suggestions are done** (Phase 17 in the same doc): the app builds with Vite, lists are shared and no longer capped at 100, deactivated records can be restored, the sidebar fits a phone, the chat loads on demand and holds no secret, and `npm run deploy:portal` replaces the manual copy.
- **The chat answers from the right tables.** The agent had no instructions and read Dataverse's built-in `task` table, so it said there were no tasks. It now has instructions (`agent/instructions.md`), published on 31 December 2026. Checked against live data with test records: open tasks, overdue, personal, finished and deactivated tasks, ideas, meetings, adding a task and deactivating one. It asks before it changes anything and deactivates instead of deleting.
- **The agent is closed to anyone who has not signed in**, and works with the signed-in user's own Dataverse access (see Copilot Studio Integration). Checked the same day: a script with no sign-in gets a sign-in card and no data; in the app's chat the sign-in is silent, and reading, adding and deactivating tasks all work.
- **The agent holds a conversation, and knows what day it is for the user.** It asks when something is missing, answers follow-up questions, and uses the user's own date for "today" (see "Three things about the agent" in Copilot Studio Integration). Checked in the app's chat with the browser's clock set twelve hours back, so that the user's date and the UTC date differed.
- **Note text is cleaned before it is shown** (`src/utils/safeNoteHtml.ts`), the sign-in page follows the light or dark theme, and Accounts and Contacts say "New Account" and "New Contact" like every other page.
- **Fixed and live on 1 January 2027:** a New Impact saved with no date is dated today, and notes say when they can't be loaded, say when a file can't be downloaded, and can't be added or deleted on a deactivated record. A name of only spaces no longer enables Save in New Account or in the account panel's Add forms, and a note's file that has no content says so. The eight New forms and the five Add forms in the account panel save a name without the spaces typed before or after it, and the two contact forms do the same for the email, the phone and the job title. The Phone box in Add Contact is a phone box (`type="tel"`), as it is in New Contact. Checked on the live site with test records (the empty file by tests only).
- **Tests.** 615 tests in 28 files run with `npm test` (1 January 2027). They cover the data layer, the hooks, the shell, the chat launcher, the chat's silent sign-in and the date it sends, note cleaning, the Deactivated page and the deploy checks, and since 1 January 2027 the eight list pages (`listPages.test.tsx`, `Tasks.test.tsx`, `Personal.test.tsx`), the board (`MyBoard.test.tsx`), the side panel's fields (`RecordPanel.test.tsx`), notes (`NotesTimeline.test.tsx`), the New Impact form (`Impacts.test.tsx`), the seven panels and the account panel's Add forms (`panels.test.tsx`) and the command bar (`CommandBar.test.tsx`). The first 453 of those tests were written for code that already existed, so they were checked by breaking the code on purpose, one line at a time, 537 times (Phase 20 in [docs/HOW-I-WAS-BUILT.md](docs/HOW-I-WAS-BUILT.md)). Home and its Insights tab, the sign-in page and the conversation itself (`CopilotChatBody`) have no tests of their own yet.

### Not done yet

Nothing is left for the owner in Copilot Studio. Both items that were here were done on 1 January 2027: the agent's Direct Line secrets were regenerated (the old one was readable in every build published before 31 December 2026; the app does not use them), and the agent was given a new model (see Copilot Studio Integration).

Not checked against live data: reading past the first page of 500 rows (covered by tests only; the environment holds too few records).

Smaller things noticed and left alone:

- The related lists inside the account and contact panels (`getXxxByAccount`, `getXxxByContact`) still read a single page. They were never capped at 100, and one page is Dataverse's default of up to 5,000 rows, but they do not go through `listRequest`. Notes read the newest 50.

- The agent's Escalate topic is the untouched template ("Escalating to a representative is not currently configured for this agent"). "Talk to a person", or three replies in a row that it cannot make, shows it.
- The very first silent sign-in after sign-in was made required showed the Login card for a moment and then signed in anyway. The next eight conversation starts showed no card. Not reproduced, cause not found.
- The first time a user connects (see "Each user connects once"), a second Copilot Studio tab opened by itself and closed again. Where it came from was not found. It has not happened since.
- Four conversations with the agent at once got one "GenAIToolPlannerRateLimitReached" error. One at a time never did.
- A parked record that no longer exists keeps its tile. Opening it shows "couldn't be opened"; the X removes it.
- On a busy machine the whole suite takes about 100 seconds instead of 36, and a test can then run past the 5-second limit. Seen 1 January 2027: `Impacts.test.tsx`, "dates an impact today when the date is left empty", failed at 5.4 seconds inside `npm run deploy:portal`, which stopped before touching the portal. It passed three times on its own and in the next full run.
- A New dialog opened from the address bar (`?new=true`) while a side panel is open shows on top of the panel, which stays open behind it. Seen once while checking something else; nothing in the app links that way.
- `src/pages/Activities.tsx` and `src/pages/Customers.tsx` are not routed, and `public/images/banner-bg.png` is not referenced.

### Checking a change locally

- Sign-in works only on `http://localhost:3000/work/`, the registered redirect URI. `vite.config.ts` pins port 3000 and `npm start` fails if it is taken, instead of moving to another port.
- The chat connects in `npm start` as well as in a production build.
- Drag-and-drop on the board is native HTML5. Browser automation that simulates a mouse drag may not trigger it; dispatching `dragstart`, `dragover` and `drop` events from page script does.
- To see a phone layout without resizing the window, load `/work/#/` in a 390px-wide iframe inside a signed-in tab.
- Test records created for a check should be named so they are easy to find (for example with a `ZZ TEST` prefix) and deleted afterwards.

## Git Workflow

- Commit freely with descriptive messages
- Branch naming: feature/*, fix/*, chore/*

## Azure Deployment

**Live URL:** https://www.ohgeesolutions.com/work/

This repo is not deployed on its own. Its build is copied into the sibling `og-portal` repo at `public/work/`, and pushing `og-portal` to `main` deploys it. `npm run deploy:portal` does the test, build, checks and copy; add `-- --push` to commit and push the portal as well. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#build-and-deploy).

**Keep these four settings, or `/work` breaks:**

1. `vite.config.ts` has `base: "/work/"`
2. `src/App.tsx` uses `HashRouter`, not `BrowserRouter`
3. Image paths in code start with `${import.meta.env.BASE_URL}`, not a bare `/images/...`
4. `src/auth/msalConfig.ts` sets `redirectUri` and `postLogoutRedirectUri` to `window.location.origin + "/work/"`

The deploy script checks the first and the fourth in the finished build and stops before touching the portal if either is wrong.

**Do not deploy to the old `dv-front-end` Static Web App** (`rg-og-dv-spa-etc`). It is parked for rollback, and current builds do not work there because they expect to be served from `/work`.

This repo is public and `og-portal` is private. Keep the portal's resource names and hostnames out of these docs.
