# My Work — How I Was Built

**Last Updated:** January 2027

---

## The Short Version

My Work is a React single-page application built almost entirely through conversations with Claude Code. The human (O'G) provided direction, design taste, and Dataverse domain knowledge. Claude wrote the code, built the components, and iterated on the design. The result is an internal business tool that manages customer data in Microsoft Dataverse with a custom UI, dark/light theming, and an embedded Copilot Studio AI assistant.

In December 2026 a newer Claude model reviewed the finished app, fixed a set of bugs, and redesigned how it looks and works. That round is Phase 16. Phase 17 finished the review's remaining suggestions: a new build tool and tests, lists that load once, a way to restore deactivated records, a sidebar that fits a phone, and a chat with no secret in it. Phase 18 found out why the chat's agent said there were no tasks, and gave it instructions. Phase 19 closed the agent to anyone who has not signed in, and made it hold a conversation. Phase 20 wrote tests for the pages, panels and board that had none, checked them by breaking the code they guard, one line at a time, and fixed what they found.

---

## The Stack Decision

**Why React + Dataverse?**

O'G is a Microsoft technical seller. The data already lived in Dataverse (accounts, contacts, tasks, ideas, impacts, projects, meeting summaries). The question was: build a custom front-end that's cleaner and more opinionated than a model-driven app, or keep using the out-of-the-box experience?

The answer: build a custom React SPA. It serves double duty -- a real daily-driver tool and a reference architecture for enterprise customers evaluating React + Dataverse + Azure Static Web Apps.

**Why Fluent UI v9?**

Microsoft's own design system. Consistent with the platform story, and the DataGrid component handles the tabular data patterns well. The entire app uses Fluent UI components -- no mixing of component libraries.

**Why Azure Static Web Apps?**

Zero server management, global CDN, automatic SSL, SPA routing built in. For a client-side-only app that talks directly to Dataverse, there's no need for a backend server. The app originally had its own Static Web App; it now ships inside the `og-portal` site (see Phase 15).

---

## How It Was Built

Each phase is written as things stood when it was built. Phase 16 replaced a good part of phases 2, 3, 4, 7, 8, 10, 11, 13, and 14: the view/edit dialogs, the three-column board, the per-page colors, the tile tooltips, the tile color dots, and the chart-first home page. Read those phases as history. Phase 16 and the other docs describe the app as it is now.

### Phase 1: Foundation

The first conversations established the core architecture:

- **Prompt pattern:** "Create a React SPA with MSAL authentication that connects to Dataverse Web API"
- **Result:** `App.tsx` with provider hierarchy (MSAL -> Theme -> Fluent -> Router), `dataverseService.ts` with the `apiRequest` helper, `msalConfig.ts` with Azure AD settings
- **Key decision:** Token provider pattern -- `TokenProviderSetup` gates the entire app until the Dataverse token is ready. Every API call gets a fresh token via the registered provider function.

### Phase 2: Entity Pages

Each entity page followed the same pattern, built one at a time:

- **Prompt pattern:** "Add a Tasks page with DataGrid showing all action items, with create/edit/view dialogs"
- **Result:** 7 entity pages (Accounts, Contacts, Tasks, Ideas, Projects, Impacts, Meeting Summaries) all following the same conventions
- **Key decision:** Inline edit pattern -- view dialogs double as edit dialogs via an `isEditing` toggle. No separate edit page or modal. This kept the code simple and the UX fast.

### Phase 3: Dashboard (now My Board)

The board page went through the most iterations:

- **Started as:** Simple card grid with counts
- **Evolved to:** Quick create bar + parking lot strip + projects strip + work tile grid + right sidebar with tabbed Ideas and Pinned Notes, then reorganized into a four-column kanban layout (Parking Lot | Work | Projects | Ideas). Later renamed from "Dashboard" to "My Board" (`/board`) when a new analytics dashboard was added as the home page.
- **Key decisions:**
  - Inline view/edit dialogs on the board (clicking an action item, idea, or project opens its full dialog without navigating away)
  - Parking lot for bookmarking (localStorage, max 5 items)
  - Tile-based layout instead of lists (160px tiles for strips, 3-per-row grid for work)
  - Ideas moved from a main-area strip to a tabbed right sidebar (alongside pinned notes) for better use of space, then later to its own dedicated column
  - Projects strip added to the main area, giving projects first-class board visibility

### Phase 4: Design System

The visual identity emerged through iteration:

- **Started with:** Default Fluent UI theming (Microsoft blue)
- **Evolved to:** Custom `ogBrand` palette based on `#4a9eff`, Inter font everywhere, subtle 1px borders over shadows, lowercase monospace section headers, accent-colored DataGrid left borders
- **Key decisions:**
  - Dark theme as the primary experience (`#0a0c10` background)
  - Each entity type gets its own accent color (red for tasks, purple for ideas, amber for impacts, etc.)
  - Cards: 8px radius, 1px border, no box shadow, hover = bg color change (no translateY)

### Phase 5: Copilot Integration

Adding the AI assistant:

- **Prompt pattern:** "Add a floating chat widget connected to Copilot Studio via Direct Line with SSO"
- **Result:** `CopilotChat.tsx` with Bot Framework Web Chat, SSO token exchange middleware, rocket icon button
- **Key decisions:**
  - Rocket icon as the chat trigger (matches the favicon)
  - SSO token exchange so users never see a sign-in card (it first ran in Phase 19, and had to be corrected there)
  - Direct Line secret in `.env` (build-time), exchanged for conversation token at runtime. Phase 17 removed the secret

### Phase 6: Notes & Attachments

The NotesTimeline component:

- **Prompt pattern:** "Add a notes timeline to accounts, tasks, ideas, and projects with file attachments and pinning"
- **Result:** Shared `NotesTimeline` component with add/delete/pin/download capabilities
- **Key decision:** Polymorphic `annotations` table in Dataverse -- one table handles notes for all entity types via the `objectid` lookup

### Phase 7: Tile Tooltips

Adding discoverability to the compact dashboard tiles:

- **Prompt pattern:** "Add Fluent UI Tooltip components on all dashboard tiles so hovering shows the full record details"
- **Result:** All work, project, and parking lot tiles wrapped with Fluent UI `Tooltip` (`withArrow`, `showDelay={400}`). Each tooltip shows the full details that get truncated on the small tile.
- **Key decisions:**
  - Work tile tooltips show name, description (4-line clamp), date, account, status, and priority
  - Project tile tooltips show name, description, and account
  - Parking lot tile tooltips show name and entity type
  - Positioning varies: `"above"` for work tiles, `"below"` for projects and parking lot to avoid overlapping content above/below
  - 400ms delay prevents tooltips from firing on casual mouse movement

### Phase 8: Dashboard Status Badges & Priority Order

Improving tile information density and dropdown UX:

- **Prompt pattern:** "Add status pill badges to dashboard work tiles and reorder priority dropdowns"
- **Result:** Work tiles now show a colored status pill badge at bottom-right (Pondering, In Progress, Pending Comm., On Hold, Wrapping Up) using the same `<span>` renderBadge-style pills as entity page DataGrids. Top Priority and Overdue indicators were also converted from Fluent UI `Badge` components to the same pill style for visual consistency. A `taskPriorityOrder` array was added to `types/index.ts` to control dropdown display order across the app.
- **Key decisions:**
  - Status badges use short labels (`statusShortLabels`) and matching colors (`statusColors`) defined in Dashboard.tsx
  - All pill badges (status, Top Priority, Overdue) now use the same consistent `<span>` style: semi-transparent colored background, 9px font, 4px border-radius
  - Priority dropdown order changed to ascending severity: Low, Eh, High, Top Priority (top priority moved to last/bottom position instead of third)
  - `taskPriorityOrder` array is the single source of truth for dropdown order, used by Tasks, Dashboard, Accounts, and Personal pages

### Phase 9: View Toggles & Chat Reset

Improving page flexibility and chat UX:

- **Prompt pattern:** "Add list/tile view toggle to Tasks and Personal pages, and a reset button to Copilot chat"
- **Result:** Tasks page now has a toolbar toggle switching between DataGrid (list) and 220px tile cards. Personal page got a page header, search box, and its own list/tile toggle (DataGrid with cyan border vs. tile grid). CopilotChat gained a reset/clear button (ArrowReset24Regular icon) in the chat header that tears down the Direct Line connection and starts a fresh conversation. Dashboard right sidebar font sizes normalized to 11px.
- **Key decisions:**
  - View mode preferences persisted to localStorage (`og-tasks-view-mode`, `og-personal-view-mode`) so users keep their preferred layout across sessions
  - Tasks defaults to list, Personal defaults to tiles — matching each page's primary use case
  - Chat reset fully tears down and rebuilds the Direct Line connection rather than just clearing messages, ensuring a clean state

### Phase 10: Universal View Toggles, Dashboard Drag-and-Drop & Work/Personal Toggle

Expanding interactivity across the app:

- **Prompt pattern:** "Add list/tile view toggle to all entity pages, drag-and-drop on the dashboard, and a work/personal toggle on the work column"
- **Result:** All 8 entity pages (Tasks, Personal, Ideas, Projects, Contacts, Impacts, Accounts, Meeting Summaries) now have a list/tile view toggle in the toolbar switching between DataGrid and 220px tile cards. Dashboard columns support drag-and-drop: items can be dragged from Work/Projects/Ideas into the Parking Lot, and items within any column can be reordered. A w/p toggle in the Work column header switches between work and personal action items.
- **Key decisions:**
  - View preference persisted to localStorage per page so each page remembers the user's choice independently
  - Drag-and-drop uses HTML5 drag events for zero-dependency implementation
  - Custom column ordering persisted to localStorage so reordering survives page refreshes
  - Work/personal toggle is a small inline button in the column header rather than a dropdown, keeping the dashboard compact

### Phase 11: Tile Color-Coding, Idea Priority & Project Lookups

Adding visual priority to tiles and expanding entity relationships:

- **Prompt pattern:** "Add colored priority dots to tiles that update Dataverse priority on click, plus new fields for ideas (priority, project) and meeting summaries (project)"
- **Result:** New `TileColorPicker` component renders 4 colored dots + clear button on tile hover (top-right corner). Two operational modes: priority-driven (Tasks, Ideas, Personal -- writes `tdvsp_priority` to Dataverse) and localStorage-driven (Projects, Parking Lot -- visual-only via `og-tile-colors`). Ideas gained `tdvsp_priority` (choice) and `tdvsp_Project` (project lookup) fields. Meeting Summaries gained `tdvsp_Project` (project lookup). All new fields wired through types, service layer, OData queries, and new/edit/view forms. `docs/SESSION-PROMPTS.md` added as a reusable prompt collection.
- **Key decisions:**
  - Tile background tints use semi-transparent RGBA colors (`rgba(..., 0.12)`) so they work in both dark and light themes
  - CSS `.tile-color-picker` rule handles hover visibility (opacity 0 -> 1) rather than React state, keeping the component simple
  - Priority dots on entity pages (Tasks, Ideas, Personal, Projects) appear on tile views only, not DataGrid rows
  - Color-to-priority mapping in `tileColors.ts` is the single source of truth for both directions (color->priority and priority->color)
  - Pages without tile colors (Accounts, Contacts, Impacts, MeetingSummaries) were intentionally excluded -- they don't have a natural priority concept

### Phase 12: Learning Task Type, Sidebar Reorg & Summaries → Meetings Rename

Adding a third task type and reorganizing navigation:

- **Prompt pattern:** "Add Learning as a third task type, reorganize the sidebar, rename summaries to meetings"
- **Result:** New `Learning` task type (468510002) added to types, Tasks page filter (Work/Personal/Learning/All), and Dashboard work column (w/p/l toggle). Sidebar reorganized: personal moved before ideas in the activity section, summaries renamed to "meetings" and moved from core to activity section. All UI labels updated from "summaries" to "meetings" (MeetingSummaries page header, search placeholder, dialogs, Accounts view dialog, Dashboard quick create/dialogs). Dashboard quick create bar now has separate task/personal/learning buttons that pre-set the task type, plus a "meeting" button replacing "summary". Work filter changed from `!== personal` to `=== work` to correctly exclude learning items.
- **Key decisions:**
  - Three dedicated quick create buttons (task/personal/learning) pre-set the `tdvsp_tasktype` field instead of requiring users to pick from a dropdown in the form
  - Dashboard work column accent color changes dynamically: red for work, cyan for personal, purple for learning
  - HatGraduation icon chosen for learning to distinguish it visually from work (Briefcase) and personal (Home)
  - "Meetings" label is more intuitive than "summaries" for the sidebar — the page component filename (`MeetingSummaries.tsx`) stays unchanged to avoid refactoring churn

### Phase 13: Analytics Dashboard & My Board Split

Splitting the home page into an analytics dashboard and a separate kanban board:

- **Prompt pattern:** "Create an analytics/insights dashboard as the new home page, move the existing kanban-style dashboard to /board as My Board"
- **Result:** New `Dashboard.tsx` at `/` renders KPI cards (Total Items, Completion Rate, In Progress, High/Top Priority), SVG donut chart for status breakdown, horizontal bar charts for priority distribution and items by account, and a stacked bar + individual bars for task types. All data computed client-side from `getActionItems()`. Quick create bar buttons now navigate to entity pages with `?new=true` instead of opening inline dialogs. Previous `Dashboard` component renamed to `MyBoard` (exported from `MyBoard.tsx`) at `/board`, retaining the 4-column layout, inline quick-create dialogs, drag-and-drop, parking lot, and inline view/edit dialogs. Sidebar reorganized with a new "insights" section containing "dashboard" (Home icon, `/`) and "my board" (Grid icon, `/board`). CSS additions: `@keyframes dashCardIn` for card entrance animations with staggered delays, and `dash-bg` class for a subtle dot-grid background pattern.
- **Key decisions:**
  - Pure SVG donut chart (no charting library) keeps the dependency footprint at zero -- the ring segments are `<circle>` elements with `strokeDasharray`/`strokeDashoffset` animations
  - Dashboard quick create buttons navigate rather than open inline dialogs, keeping the analytics page read-only and simple
  - My Board retains all the inline quick-create, drag-and-drop, and view/edit dialog functionality from the original dashboard
  - Sidebar width increased from 168px to 188px to accommodate the new "insights" section label
  - Card entrance animation is subtle (6px translateY fade-in, 0.3s) with staggered delays up to 0.16s to avoid feeling sluggish

### Phase 14: Board UX Overhaul — Parking Lot Bar, All Filter, Active/Inactive Toggle & Project Actions

Refining the My Board layout and adding data filtering capabilities:

- **Prompt pattern:** "Add project deactivate/park buttons, all-tasks filter, change personal icon to Sparkle, convert parking lot from column to horizontal bar, add active/inactive toggle per board column"
- **Result:** Five interconnected changes to the board experience. (1) Projects column tiles now have deactivate (trash) and park (car) action buttons, matching the pattern used by work items and ideas. `deactivateProject` imported and wired into the confirmation dialog handler. (2) The w/p/l toggle gained an "a" (all) option showing all task types combined, with blue `#4a9eff` accent, `CheckboxChecked24Filled` icon, and its own localStorage ordering key `og-dash-all-order`. (3) The Personal icon changed from `Home24Filled`/`Home20Regular` to `Sparkle24Filled`/`Sparkle20Regular` across all files: AppShell (sidebar + page icon), MyBoard (column header + quick create), Dashboard (task type icon + quick create), and Personal (page header). (4) The Parking Lot was converted from a vertical column (the leftmost of 4) to a horizontal collapsible bar spanning above the remaining 3 columns, with 200px-wide tiles flowing horizontally, a chevron toggle persisted to localStorage (`og-board-parking-collapsed`), and auto-expand on drag-over when collapsed. The board layout changed from 4 columns to 3. (5) Each board column header gained an A/I toggle pill for switching between active (`statecode eq 0`) and inactive (`statecode eq 1`) records. The service functions `getActionItems`, `getIdeas`, and `getProjects` now accept an optional `statecode` parameter defaulting to 0, so all other pages are unaffected.
- **Key decisions:**
  - Parking lot as a horizontal bar saves horizontal space and gives more room to the three content columns. The collapsible design lets users hide it when not needed.
  - The "all" filter addresses the use case of wanting to see every task regardless of type, useful for a quick scan of everything outstanding.
  - Sparkle icon for personal items provides better visual distinction from Dashboard's Home icon, which was previously used for both.
  - The A/I inactive toggle is column-local state (not global), so you can view inactive projects while keeping work items on active, useful for reviewing what's been completed.
  - Service function `statecode` parameter defaults to 0, meaning zero changes needed on entity pages that already call these functions.

### Phase 15: Moving Under og-portal

In April 2026, My Work moved from its own Static Web App to a path on the portal site:

- **Prompt pattern:** "Combine the sites into one at ohgeesolutions.com, with og-portal as the main site"
- **Result:** My Work is served at `/work/` on the portal. This repo stays the source, and its compiled build is copied into `og-portal`, which deploys it. The old Static Web App is parked for rollback.
- **Key decisions:**
  - Copy the build instead of merging the repos, so a problem in My Work doesn't break a portal deploy.
  - Switch from `BrowserRouter` to `HashRouter`. A Static Web App allows only one fallback page, and the portal already uses it. The cost is a `#` in the URLs.
  - Leave `/work/*` out of the portal's sign-in, so users sign in once, through MSAL.
- **Lesson:** The MSAL redirect URI has to include `/work/`. With only the site origin, sign-in returned to the portal home page, where MSAL isn't loaded, and users looped back to the login page.

### Phase 16: Review, Bug Fixes & Redesign

In December 2026 a newer Claude model was asked to look at the whole app before changing anything:

- **Prompt pattern:** "check out this app. it was built using an older model and i want to make it more modern and improve the ux. ... what are your top 5-10 suggestions on how to make this app better?" and then "do the bug fixes and the first five suggestions"
- **Result:** The review read the code and used the live app, then came back with a short list of bugs and nine suggestions, biggest UX wins first. O'G chose the bug fixes and the first five suggestions. The bug fixes went out first, on their own. The five suggestions were then built together as one redesign: Home, the board, the side panel, the look, and the Ctrl+K bar. Suggestions 6 to 9 were left for a later round, which is Phase 17.
- **The nine suggestions:**
  - (1) Open on what's next, not charts. Lead with overdue, due this week, top priority, and waiting on others.
  - (2) Make the board a real board. Its columns were Work, Projects, and Ideas, so dragging could not change a task's status.
  - (3) Edit in place. Changing anything took open, Edit, change, Save in a dialog.
  - (4) Calm the look. One accent color, larger text, and plain labels in place of single letters and icons.
  - (5) One search-and-create bar on Ctrl+K. There was no search across records and there were no shortcuts.
  - (6) Fix the chat: the Direct Line secret ships in the bundle, and the chat code is about half of the download even when the chat is never opened.
  - (7) Make data feel instant and safe: every page refetches behind a spinner, lists stop at 100 records, a failed load looks like an empty list, and a deactivated record can't be restored in the app.
  - (8) Keyboard and small screens.
  - (9) Refresh the foundation: Create React App is retired, and there are no tests and no automated deploy.
- **Bug fixes:**
  - The sign-in logo was blue on a blue square, so it could not be seen. It is now white.
  - Completed tasks with an old date showed in red as overdue. Overdue now means the date is before today and the task is not complete.
  - Date-only columns showed one day early in US time zones. `parseDate` in `src/utils/formatDate.ts` reads them as the calendar day they name.
  - Status, priority, and type names and colors were defined separately on each page and disagreed: "Eh" in one place and "Medium" in another, "Recognized" for "Pondering", and a different order in the chart. They now come from one file, `src/utils/taskMeta.ts`.
  - The floating chat button covered the buttons on the last row of a list. Pages now leave room below the last row.
  - Found during the redesign: creating an idea or a meeting with a project selected failed, because the link was written `/tdvsp_Projects(...)`. It is now `/tdvsp_projects(...)`.
- **Key decisions:**
  - Home leads with a Today tab: Overdue, Next 7 days, Top priority, Waiting on others. The charts were kept and moved to an Insights tab instead of being thrown away.
  - The board's columns became the six task statuses, so a drag now means something: it changes the status, and the change is saved at once.
  - A record opens in a side panel, not a dialog. The page stays in view behind it, and one panel per record type serves every page, Home, the board, the parking lot, and the command bar. Before, each page carried its own view/edit dialog and the board carried more copies.
  - Every field in the panel saves on its own, so there is no Edit, Save, or Cancel. The cost: several edits can't be thrown away together, and Escape only undoes the field you are still in. To make that safe, a failed save puts the old value back and a message names the field.
  - The New dialogs stayed. A record that does not exist yet needs a step where you confirm it.
  - The command bar replaced both rows of quick-create chips, the one on the old dashboard and the one on the board. It also added what the app never had: search across every kind of record.
  - After a change, the code announces it (`notifyDataChanged`), and anything showing that kind of record reloads quietly (`useDataChanged`). The list behind the panel stays current without the page knowing the panel exists.
  - One accent color. Status and priority keep their own colors, always with the name beside them, and overdue dates are red. Everything else is neutral. Priority names follow Dataverse: Low, Eh, High, Top priority.
  - Framer Motion and the glass styles were removed outright, not restyled.
- **Dropped from the board, and why:**
  - The Projects and Ideas columns. Projects and ideas have no status, so they have no place on a status board. They keep their own pages and can still be parked.
  - The quick-create chips and their dialogs. Ctrl+K and "Add task" at the top of each column do the job.
  - Hand-ordering of cards within a column. A column now sorts by priority, then date, so its order means the same thing every time. The six saved orders in localStorage are no longer read.
  - Hover tooltips. Clicking the name opens the whole record in the side panel.
  - The one-letter toggles (w p l a, and A I) and the car and trash icons. Labelled controls replaced them: a Task type filter, a "Show deactivated" switch, and Park and Deactivate in each card's menu.
  - The tile color dots. They did two jobs that looked the same: on tasks and ideas they set the real priority, and on projects and parked items they only stored a color in the browser. Priority is now changed through its pill.
  - Glass styling and entrance animations, as part of calming the look.
- **Found in the browser, after the tests passed:**
  - Muted text was too faint to read: about 2.3:1 contrast in dark mode and 3.9:1 in light. Secondary and muted text now meet 4.5:1 on every background they sit on.
  - The Insights bars did not draw until something else re-rendered the page. Their animation is switched off.
  - Six board columns did not fit a laptop screen without scrolling sideways. The columns now narrow to fit.
  - The Add task box on the board closed after every task. It was disabled while the task saved, and a disabled box loses focus. It is now read-only while saving, so it stays ready for the next task.
  - The Notes heading showed twice in the side panel.
  - Deactivating a record from a list row left it in the parking lot. Every way of deactivating a record now unparks it.

### Phase 17: The Last Four Suggestions

On 31 December 2026, in a fresh session, the four suggestions left over from the review were built:

- **Prompt pattern:** "lets continue now that i've cleared." Claude had no memory of the earlier session, so it read the project notes, found the four suggestions listed under "Not done yet", and asked which to pick up. The answer: "start working on all of them".
- **Result:** Four rounds, each committed on its own, in an order chosen so that each made the next one easier: the foundation first, so everything after it could be written test-first; then data; then small screens and the keyboard; then the chat; then a one-command deploy.
- **(9) Foundation:**
  - Create React App was replaced with Vite. `index.html` moved to the top of the repo, `"homepage": "/work"` became `base: "/work/"` in `vite.config.ts`, and `process.env.PUBLIC_URL` became `import.meta.env.BASE_URL`. The dev server is pinned to port 3000, the only address sign-in is registered for, and stops if the port is taken instead of quietly moving.
  - Vitest and Testing Library run the tests. The first ones covered the helpers that already existed (dates, the parking lot, status and priority names). Every later round wrote its test first and watched it fail. There were 94 tests at the end of this phase, 123 after Phase 19, and 615 after Phase 20.
  - `npm run deploy:portal` replaced the list of copy commands. It tests, builds, checks that the build is fit to be served from `/work`, and only then touches the portal repo.
- **(7) Data:**
  - Each list is loaded once and shared by every page, the side panels, the dropdowns, and the Ctrl+K bar. Coming back to a page shows it at once; a list older than 30 seconds is refreshed behind what is showing.
  - The 100-record cap is gone. Lists are read 500 rows at a time until there are no more.
  - A failed load says "couldn't be loaded" with Try again. It used to look like an empty list.
  - A deactivated record can be restored: Undo on the message, Restore at the top of its panel, or the new Deactivated page.
- **(8) Keyboard and small screens:**
  - Under 720px the sidebar starts closed and opens over the page, then gets out of the way when a page is chosen.
  - "Skip to content" is the first Tab stop, the current page is marked for screen readers, and the sidebar's button has a name.
- **(6) Chat:**
  - The Direct Line secret is gone from the app. The chat asks the agent's own token endpoint in Copilot Studio for a conversation token.
  - The chat code is in its own file, fetched when the rocket is first clicked. The first download went from 5.1 MB to 1.6 MB (1.29 MB to 0.43 MB compressed).
  - The chat window fits a phone, keeps its conversation when closed, and connects in development as well as in a production build.
- **Key decisions:**
  - A small list cache of its own, not a data-fetching library. It is about 150 lines, adds no dependency, and its whole behavior fits in one table in the architecture doc.
  - Restore is offered where the need shows up: on the message straight after a slip, on the record itself, and on a page for the ones found later.
  - **The token endpoint, not a server to hide the secret.** The plan going in was a small server function that would hold the secret and hand out tokens. Before building it, Claude looked at how the agent was actually set up, and found that its token endpoint already answered without any secret. The secret in the bundle had been guarding a door that was open next to it. A server would have added a function, a key to store, and a deployment, and protected nothing more. Using the token endpoint removed the secret altogether. What protects the agent is its sign-in, which is set in Copilot Studio.
  - The deploy script stops after the copy unless it is told to push. Publishing stays a decision.
- **Found in the browser, after the tests passed:**
  - In development the chat hung on "Taking longer than usual to connect". React mounts every new component twice in development. The first fix, ignoring Web Chat's request to end the connection, was not enough. Reading Web Chat's source showed the real cause: on the first unmount it stops listening, which abandons the "start conversation" call and leaves the connection stuck at "connecting". The fix (`steadyConnection`) opens the real connection once and keeps it open however often Web Chat comes and goes.
  - The "Skip to content" link pointed at `#main-content`. This app's router owns the `#` part of the address, so following the link would have changed the page. It now moves focus itself.
  - The avatar was cut off in the closed sidebar.
  - The last check before publishing turned the whole app into a blank page. The browser tab still held an older copy of the app, and when the rocket was clicked, the chat file that copy asked for was no longer on the server. That is what happens to anyone who has My Work open while a new version is published. A failed download of the chat now stays inside the chat window, which says the assistant couldn't be loaded and offers to reload the page.
  - A scripted change to seven pages wrote "if the load failed, show the failure message". That would have hidden rows that were already on screen whenever a refresh failed. It became "if the load failed and there is nothing to show".
- **Checked in the running app, against live Dataverse:** moving between five pages made no requests and showed no spinner; deactivate, Undo, the Deactivated page, and Restore from the panel; a simulated outage with an empty list and with rows already showing; the shell and the chat at phone width; the skip link by keyboard; and a real question to the agent, answered with no sign-in card and no call to the old secret exchange. Test records were named "ZZ TEST" and deleted afterwards.
- **Not checked live:** reading past the first 500 rows. The environment does not hold that many records, so paging is covered by tests only.
- **Left for the owner:** regenerate the agent's Direct Line secrets in Copilot Studio, since the old one was public, and decide whether the agent should require sign-in for every conversation.

### Phase 18: The Agent's Wrong Answer

Later on 31 December 2026, the one thing Phase 17 had noticed and not looked into: the chat said there were no tasks when there was one.

- **Prompt pattern:** "start on the agent's wrong answer."
- **How the cause was found:** nothing was changed until the cause was known. Copilot Studio saves a transcript of every conversation in Dataverse, and the transcript of the failed question lists each step the agent took. It searched Dataverse for "tasks", was shown Dataverse's built-in Task table, read that table, and found it empty. My Work keeps its tasks in its own table, which Dataverse calls Action Item. The agent had no instructions at all, so nothing told it which table the app means.
- **How the cause was proved:** a small script asked the agent the same question the way the app's chat does. With three test tasks in the app it answered "no tasks". Asked again with one sentence added, naming the right table, it listed all three. So the agent and its tool worked; the only thing missing was what it had never been told.
- **The fix:** instructions for the agent, kept in `agent/instructions.md` and published to Copilot Studio. They name the app's tables, say what "open", "overdue" and "waiting on others" mean, tell it to ask before changing anything and to deactivate instead of delete, and to answer in short lists that fit the chat window. No app code changed.
- **Checked against live data:** open tasks, overdue, personal, finished and deactivated tasks, ideas, meetings with none on record, adding a task and deactivating one. Each answer was compared with what Dataverse held. Test records were named "ZZ TEST" and deleted afterwards.
- **Found along the way, and more serious than the bug:** the test script never signed in, and the agent answered it anyway, and added and deactivated records for it. The agent's Dataverse tool runs on its maker's connection, a System Administrator, and the agent asks for sign-in only "as needed", which is never. Phase 17 had called sign-in the thing that protects the agent and left the setting as a decision. It is not a decision any more: until the agent requires sign-in and its tool uses the end user's credentials, anyone with the token endpoint's address can read and change the environment through it.
- **Left for the owner:** those two settings in Copilot Studio, then a check that the chat still works.

### Phase 19: Closing the Agent

The same night, the two settings Phase 18 left for the owner, and the small things the review had noticed and left alone.

- **Prompt pattern:** "do what you need to do."
- **One setting at a time,** so that each change could be told apart from the next. First, sign-in required for every conversation. The script that had read and changed records without signing in was run again: it got a sign-in card and no data.
- **The app's silent sign-in had never run, and was wrong.** The chat was written to wait for a sign-in request in one form and answer in another; the agent sends neither. It sends a sign-in card that says it will also take a token the user already has. The chat now looks for that card, answers it with the user's token, and keeps the card off the screen; if the agent does not take the token, the card is shown. The test was written first, as a small piece of logic with no browser in it (`src/utils/signInExchange.ts`).
- **A message nobody should see.** The agent said "I'll need you to sign in" before every sign-in. With a silent sign-in that sentence was the only visible part of it, so it was taken out of the agent's Sign in topic.
- **Second, the agent's Dataverse tool was moved from its maker's credentials to the signed-in user's.** The first question then gets "Let's get you connected first" and a link; the page it opens connected Dataverse with the account already signed in, and the answer arrived in the chat. Later conversations go straight to the answer.
- **Checked in the app's own chat window, against live data:** the greeting with no sign-in shown, open tasks, a follow-up question, adding a task (it asks first), and deactivating one (it says it deactivates instead of deleting, and asks first). Each was compared with what Dataverse held.
- **A wrong conclusion, corrected.** The agent's "today" is the UTC date, so on a US evening it calls a task due today overdue. A line was added to its instructions with two formulas, the time now and the user's time zone. Follow-up questions then got "I'm not sure how to help with that", the line was blamed, taken out, and written up as the cause. It was not. The same reply came back on the live site with the line gone. The cause was a setting that had been off all along: "Use general knowledge". With it off, Copilot Studio discards every reply that does not come straight from a lookup, so the agent could not ask "What's the name of the task?" or answer "Which one should I do first?". Earlier checks had never asked a follow-up that needed no lookup. The setting was turned on, and the instructions gained a line that keeps the agent to the user's work.
- **Today, for the user.** Once the agent could say what it knew, it said its time zone for the user was UTC: the zone the chat sends with each message does not reach it. So the chat now sends the user's own date with every message, and one line of the instructions reads it. Checked in the app with the browser's clock set twelve hours back, so that the user's date was 31 December while UTC was 1 January: the agent called the 31 December task due today, not overdue, and dated a new task 31 December.
- **Two lessons.** Test an agent change with a second and a third question, not only the first. And when two things change at once, the first explanation that fits is not proved.
- **Small things from the review:** note text is cleaned before it is put on the page (formatting is kept; scripts, images, frames and anything that runs on a click are removed); the sign-in page follows the light or dark theme instead of always being dark; Accounts and Contacts say "New Account" and "New Contact" like every other page.
- **Left for the owner:** regenerate the agent's Direct Line secrets, and pick a new model for the agent before 15 February 2027.
- **Both done the next morning.** On 1 January 2027 the owner regenerated the secrets, gave the agent a new model, renamed it from "o'g" to "my agent", and published. The live chat was then asked four things in one conversation: open tasks, which to do first, adding a task (it asked before creating), and a question that has nothing to do with My Work (declined). Every answer was right, and a caller that had not signed in still got only the sign-in card. The new model wrote longer answers than the instructions ask for, and the greeting said "Hello, I'm my agent", because it used the agent's name. Both were fixed the same morning: the greeting now says "Hello, I'm your My Work assistant", and three lines in the instructions keep the answers short. The same conversation was run again to check.

### Phase 20: Tests for the Rest

1 January 2027: tests for the parts of the app the earlier rounds had left without them, and fixes for what those tests found.

- **Prompt pattern:** "start on the tests." Then: "fix the impacts date and the notes findings." Then: "fix the spaces-only name and the empty attachment." Then: "trim the names before saving." Then: "trim the email, phone and job title too." Then: "make the add contact phone box type tel too."
- **What was added:** 453 tests in eight files, which took the total from 123 to 576. One file runs the same sixteen checks against each of the eight list pages, and another runs the same ten against each of the seven panels. The rest cover what only one page or panel does: the board's columns, drag-and-drop, Add task and the parking lot; each panel's own fields; the Add forms in the account panel; notes; the self-saving fields; the command bar.
- **A test written after the code passes the first time,** and a test nobody has seen fail proves nothing. So these were checked the other way round. The code was broken on purpose, one line at a time (a save that sends nothing, a filter that is ignored, a message that is not shown), and the tests were run against each break: 537 breaks in all.
- **Three breaks got past the tests,** and the three tests were fixed. Two are worth remembering. One checked that the "Are you sure?" question closes after a deactivate fails. In the test DOM that dialog was marked hidden (why is below), so the check found no dialog whether it had closed or not. It now looks for the dialog's title. The other checked that every box in a deactivated record's panel is read-only, and never looked at the date boxes, because the test library does not count a date box as a text box.
- **The first run of breaks edited the working files,** and stopping it part-way left one line deleted in the Tasks page. It was found and put back. Every later run broke a scratch copy of the source instead, several copies at a time.
- **What the tests found in the app:** the New Impact form marked its date as required but let it be saved blank; notes that failed to load showed "No notes yet"; a file that failed to download said nothing; the X that takes a chosen file off a note had no name for a screen reader; a deactivated record's panel still let notes be added and deleted; and a name of only spaces is accepted by the New Account form and by the Add forms in the account panel.
- **Five of the six were fixed,** each starting as a test that failed. A New Impact saved with no date is dated today, as a New Task already was, and the form no longer calls the date required. Notes that can't be loaded say so, with Try again. A failed download says so. The X has a name. A deactivated record's notes can be read and downloaded, but not added or deleted. The spaces-only name was not asked for and was left alone at first. That made 588 tests in 28 files.
- **Tests that failed only on a busy machine.** Running the new tests showed older panel tests failing now and then: a different handful each run, and only while the machine was busy with other work. A copy of the tests from before the change failed the same way, so the new tests were not the cause. The page, saved at the moment of a failure, showed why. A dialog that opens straight after another one can be left marked hidden in the test DOM, because a test clicks faster than the dialog library's focus handling runs, and the tests looked for buttons by the role a screen reader would see. The panel tests now find a dialog by its label and look at hidden elements too. Before, every run of the whole suite on the busy machine failed somewhere; after, four runs in a row passed. In a browser the dialog on top was not hidden, so this was the tests and not the app.
- **The breaks were run again.** A test that fails now and then can "catch" a break by accident. So the 253 breaks that the panel tests judge were run again against the steadied tests, and all 253 were caught again.
- **Deployed the same day,** and checked on the live site with test records, which were deleted afterwards. An impact saved with no date was dated 1 January 2027, and a deactivated task showed its note with nothing to add or delete one with. The message for notes that can't be loaded was checked on a local copy, by making the notes request fail.
- **The sixth, and one more, later that day.** Spaces are no longer taken for a name by the New Account form or by the Add forms in the account panel. And a note's file that comes back with no content now says so; before, clicking it did nothing. Seven more tests made 595. Deployed, and the two forms checked on the live site. That check showed something else: a name is saved as it was typed, so spaces in front of it are saved too. Left alone at first.
- **And that one, the same day.** The eight New forms and the five Add forms in the account panel now leave out the spaces typed before or after a name (first and last name for a contact). The board's Add task, the command bar and the side panel already did. Thirteen more tests, one for each form, made 608. Deployed, and checked on the live site: an account and a task typed with three spaces on each side went into Dataverse without them.
- **And the rest of a contact.** New Contact and Add Contact now leave the spaces out of the phone and the job title as well, and out of the email. The email needed no fix in a browser: its box is an email box, which drops the spaces by itself, so its two tests passed before anything was changed. They were made to fail by turning the box into a plain text box, and passed again with the trim alone. Six more tests made 614. Deployed, and both forms checked on the live site. Last, the Phone box in Add Contact became a phone box, as it already was in New Contact: one more test, 615, deployed and checked on the live site.

---

## Design Principles

These emerged through building, not from a design doc:

1. **Inline over navigate** -- Edit in place, create from anywhere with Ctrl+K, and open a record in a side panel over the page you are on. Minimize page transitions.
2. **Deactivate, don't delete, and offer a way back** -- All records set `statecode: 1` instead of being deleted, and can be restored in the app. Fetch queries filter by `statecode eq 0`. Annotations are the exception (actual deletion).
3. **Lowercase navigation** -- Sidebar labels and the page title in the top bar are lowercase. Headings inside pages, buttons, and field labels are sentence case.
4. **Borders over shadows** -- Subtle 1px borders define surfaces. No drop shadows, no floating cards.
5. **Save feedback** -- New forms and deactivations show a spinner on the button and disable it, with a toast on success or error. The side panel shows "Saving..." and then "Saved" in its header. A failed save puts the old value back and says so.
6. **One definition** -- Status, priority, and type names, colors, and order are defined once, in `src/utils/taskMeta.ts`. Every page reads them from there.
7. **Color means something** -- One accent color. Any other color marks a status, a priority, or an overdue date, and the name is always shown with it.
8. **Load once, show at once** -- A list is fetched once and shared. A page never makes you wait for something the app already has, and a failed load never looks like an empty list.
9. **No secrets in the browser** -- Anything compiled into the app can be read by anyone who can open it.

---

## Tools Used

| Tool | Role |
|------|------|
| Claude Code | Primary developer -- wrote all application code |
| VS Code | Editor (via Claude Code CLI) |
| npm | Package management |
| React 19 | UI framework |
| Vite | Build tool and dev server (Create React App until Phase 17) |
| Vitest + Testing Library | Tests |
| TypeScript | Type safety |
| Fluent UI v9 | Component library |
| MSAL.js | Azure AD authentication |
| Dataverse Web API | Backend data |
| Azure Static Web Apps | Hosting (through `og-portal`) |
| Copilot Studio | AI assistant agent |
| Bot Framework Web Chat | Chat widget |
| Inter (Google Fonts) | Typography |

---

## Lessons Learned

1. **Dataverse field names don't match display names.** "Task Priority" is `tdvsp_priority`, not `tdvsp_taskpriority`. An invalid field in `$select` returns a 400 and the whole list appears empty.

2. **The token provider pattern is essential.** Gating the app behind `TokenProviderSetup` prevents any API call from firing before auth is ready. Every call gets a fresh token -- no stale token bugs.

3. **Inline edit is simpler than separate forms.** One dialog with an `isEditing` toggle is less code and better UX than separate view/edit modes. But you have to reset `isEditing` and `editingId` when the dialog closes, or edit state leaks between records. Phase 16 went one step further and removed edit mode: each field saves itself, so there is no edit state left to leak.

4. **localStorage features (parking lot, view preferences, filters) are per-browser.** This is fine for a single-user tool but wouldn't scale to multi-device. If needed, these could be moved to Dataverse user settings.

5. **Direct Line secrets in SPAs are inherently visible.** The secret is in the JavaScript bundle. Exchanging it immediately for a conversation token limits the exposure, but it's not truly secret. This was first written off as acceptable for an internal tool. It was not: the app is served from a public address, so the secret was public. Phase 17 removed it.

6. **Dark theme is harder than light theme.** Getting surface colors, borders, and text contrast right in dark mode takes more iteration than light mode. The `ogDarkTheme` tokens required comprehensive overrides.

7. **Glassmorphism needs theme-aware CSS vars, not static rgba.** Dashboard KPI/chart cards and My Board columns/tiles all use `backdrop-filter: blur(14px) saturate(140%)` layered over `--glass-bg`. The variables live in `src/index.css` under `[data-theme="dark"]` and `[data-theme="light"]`, and `ThemeContext` writes `data-theme` onto `<html>` in its effect so the glass tokens flip in lockstep with the Fluent theme. Phase 16 removed the glass styles; the lesson still holds for any CSS that has to follow the theme.

8. **Recharts for the bars, SVG for the ring.** Priority, task type, and tasks-by-account are horizontal `<BarChart>` with per-bar `<Cell>` colors and `LabelList` counts. The SVG ring for status was kept — swapping it for a Recharts `<PieChart>` would have been churn for no gain. Since Phase 16 the charts live on the Insights tab, the bars are not animated, and the tooltip is a plain bordered box.

9. **Framer Motion overrides `onDragStart` / `onDragEnd` types.** Wrapping kanban tiles in `motion.div` broke the native HTML5 drag handlers at compile time — framer-motion narrows those event props to its pan-gesture signature. Fix: annotate the handler param as `(e: any)`. Runtime is unchanged because native HTML5 drag fires regardless of framer's gesture subscription. Phase 16 removed Framer Motion, and the board's cards are plain elements with native drag handlers again.

10. **Griffel `:hover` + `borderColor` quirk.** Adding `borderColor: "string"` inside a nested `:hover` selector triggers `TS2322: Type 'string' is not assignable to type 'undefined'` when the parent rule uses the `border` long-form. Drop `borderColor` from `:hover` and keep just `backgroundColor` + `transform`.

11. **A date-only column is not a moment in time.** Dataverse returns a date-only column as midnight UTC, for example `2026-04-20T00:00:00Z`. `new Date()` turns that into the evening before in US time zones, so every task and impact date showed one day early. Read the value as the calendar day it names (`parseDate` in `formatDate.ts`), compare it with the start of the local day, and write "today" as the local date, not the UTC date.

12. **Define names and colors in one place.** Status, priority, and type labels and colors were copied into each page, and the copies drifted. One page said "Eh" where another said "Medium", one said "Recognized" where another said "Pondering", and the chart used its own order. They now live in `src/utils/taskMeta.ts`, and a page that needs one imports it.

13. **Check a suspected bug against the live API before fixing it.** Reading the code suggested that `/tdvsp_Projects(...)` in a lookup binding was wrong, and that a lookup could be cleared by sending `null`. Both were guesses until they were tested. A short script created throwaway records, made each call against Dataverse, and deleted the records afterwards. The capital-P path returned a 400 ("Resource not found for the segment 'tdvsp_Projects'"), the lowercase path returned a 201, and a `null` binding cleared the lookup. The fix was then a one-word change, and the "None" choice in the side panel was known to work.

14. **Passing tests are not a look at the app.** About fifty component tests passed against a simulated browser before the redesign was opened in a real one. The first real look still found six problems, and those tests could not have caught most of them: text too faint to read, bars that did not draw, columns that did not fit the screen, a box that lost focus. The app was then walked through in light and dark mode, at desktop and phone width, with throwaway records that were deleted afterwards. Both kinds of check are needed, because they catch different things.

15. **Look at what you are about to protect before building the protection.** The plan for the chat secret was a server function to hide it. Two read-only checks of the agent showed that its token endpoint handed out tokens with no secret at all. The right fix was to delete the secret, not to build a vault for it.

16. **Cache at the list, not on the page.** Each page used to keep its own copy of its list and reload it on every visit. Seven pages, seven panels, the dropdowns, and the search bar were all loading the same seven lists. One shared copy of each made every page instant, removed a loader from every page, and gave search its results for free.

17. **A library may assume it owns what you hand it.** Web Chat ends the connection it is given whenever it unmounts. That is invisible in production and fatal in development, where React mounts components twice. Reading the library's source found the cause in minutes, after guessing had produced a fix that did not work.

18. **Move the build tool first.** Replacing Create React App before anything else meant the other three rounds could each start with a failing test. The same work in the other order would have been checked by hand.

19. **A test for code that already exists has to be made to fail.** Written first, a test fails before the code exists, and that failure shows it can. Written afterwards, it passes at once. Breaking the code one line at a time stood in for that first failure, and found three things the tests would have let through.
20. **A test that fails only sometimes is telling you something.** Running it again until it passes hides what it has to say. These failed only while the machine was busy, which pointed at timing, and the page saved at the moment of a failure showed what the timing did. It also put every earlier "caught" from those tests in doubt, so the breaks were run again.
