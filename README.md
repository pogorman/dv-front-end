# My Work

Internal business management tool built as a React SPA that interfaces with Microsoft Dataverse via Web API. Live at **https://www.ohgeesolutions.com/work/**, hosted on Azure Static Web Apps as part of the `og-portal` site.

## Tech Stack

- **React 19** with TypeScript
- **Fluent UI v9** (@fluentui/react-components)
- **MSAL** (@azure/msal-react) for Azure AD authentication
- **React Router v7** for navigation
- **Recharts** for the charts on the Insights tab of Home
- **Dataverse Web API** (v9.2) for backend data
- **Copilot Studio** agent via Bot Framework Web Chat
- **Azure Static Web Apps** for hosting, through `og-portal`

## Getting Started

```bash
# Install dependencies
npm install

# Create .env file (optional, for Copilot chat)
echo "REACT_APP_COPILOT_DIRECT_LINE_SECRET=your-secret" > .env

# Start dev server
npm start
```

The app runs at [http://localhost:3000/work/](http://localhost:3000/work/). You must authenticate with an Azure AD account that has access to the Dataverse environment.

## Commands

```bash
npm start     # Dev server at localhost:3000/work/
npm run build # Production build to ./build/
npm test      # Run tests
```

## Features

- **Home** (`/`) — Opens on what needs attention. It shows today's date and one sentence such as "2 overdue, 3 due in the next 7 days." The **Today** tab lists tasks under Overdue, Next 7 days, Top priority, and Waiting on others; each row can be marked complete or have its status and priority changed in place. The **Insights** tab holds the figures and charts (status, priority, task type, tasks by account)
- **My Board** (`/board`) — A status board for tasks, with six columns: Pondering, In progress, Pending comm., On hold, Wrapping up, Complete. Drag a card to another column to change its status, or type a new task at the top of a column. Filter by Work, Personal, Learning, or All
- **Parking Lot** — Keep up to 5 records of any kind in a bar above the board columns, to come back to. Park a record from its side panel, from a board card's menu, or by dragging a card onto the bar (localStorage)
- **Records open in a side panel** — Click a record's name anywhere and it opens on the right. There is no Edit or Save button: a field saves when you leave it or press Enter, and a dropdown saves when you pick. If a save fails, the old value comes back and a message says so
- **Search or create** — Press Ctrl+K (Cmd+K on a Mac) to find any record by name, jump to a page, or create a task or an idea by typing its name
- **Full CRUD** for Accounts, Contacts, Action Items, Projects, Ideas, Impacts, and Meeting Summaries — each page has a sortable list view and a tile view, and remembers which one you used. A "New" dialog on each page creates a record with all its fields
- **Status and priority pills** — A coloured dot and a name, the same on every page. On Tasks, Personal, Ideas, Home, and My Board, click a pill to change the value without opening the record
- **Soft Delete** — Records are deactivated (statecode=1) instead of deleted. An "Are you sure?" dialog asks first. Notes are the exception and are permanently deleted
- **Account panel** with the account's contacts, tasks, ideas, impacts, and meetings (each with an Add button) and its notes
- **Notes & Attachments** on Accounts, Action Items, Ideas, and Projects with file upload and download
- **Copilot Chat** — floating rocket icon (bottom-right) opens AI assistant connected to Copilot Studio via SSO
- **Dark/Light Theme** toggle with system preference detection and localStorage persistence
- **Collapsible Sidebar** navigation organized into sections with Fluent UI icons (all labels lowercase)
- **About this site** page with app and platform info

## Project Structure

```
src/
├── auth/           # MSAL configuration
├── components/     # AppShell, CommandBar, RecordPanel, PanelActions, Pill, Segmented, ConfirmDeactivateDialog, CopilotChat, NotesTimeline
├── context/        # ThemeContext (dark/light mode), NotificationContext (toasts), RecordPanelContext (which record is open)
├── hooks/          # useLookups (account, contact, and project lists for dropdowns)
├── pages/          # Route pages (Dashboard for Home, Insights, MyBoard, Accounts, etc.)
├── panels/         # One side panel per record type, plus RecordPanelHost
├── services/       # dataverseService.ts (Dataverse Web API layer)
├── types/          # TypeScript interfaces
└── utils/          # formatDate, parkingLot, taskMeta helpers
```

## Deployment

This repo is not deployed on its own. To release a change, build it, copy the build into the sibling `og-portal` repo at `public/work/`, and push `og-portal` to `main`. GitHub Actions there publishes the site.

The full steps, and the settings the `/work` path depends on, are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#7-deployment-architecture).

See [docs/](docs/README.md) for the full documentation index.

## Bruno API Collection

The `bruno/` folder contains a [Bruno](https://www.usebruno.com/) collection with all Dataverse Web API requests the app uses. Open it in Bruno to test endpoints directly.

**Setup:** Open Collection → select `bruno/` folder → choose **Dataverse** environment → set `token` variable to a valid Bearer token (grab from browser dev tools while app is running).

Folders: Accounts, Contacts, Action Items, Ideas, Impacts, Projects, Meeting Summaries, Annotations, Related Records.

## Documentation

- **[CLAUDE.md](CLAUDE.md)** — Coding conventions and AI assistant context
- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** — System design, auth flow, data architecture, deployment
- **[docs/USER-GUIDE.md](docs/USER-GUIDE.md)** — End-user guide for navigation, Home, My Board, records, search and create, notes, theme
- **[docs/FAQ.md](docs/FAQ.md)** — Frequently asked questions
- **[docs/HOW-I-WAS-BUILT.md](docs/HOW-I-WAS-BUILT.md)** — Build narrative with prompts, decisions, and lessons learned
- **[docs/SOLUTION_DOCUMENT.md](docs/SOLUTION_DOCUMENT.md)** — Comprehensive technical reference

### PDF Generation

Each doc has a corresponding PDF generator in `scripts/`. Requires `pip install fpdf2`.

```bash
python scripts/generate-architecture-pdf.py      # -> docs/pdf/architecture.pdf
python scripts/generate-user-guide-pdf.py         # -> docs/pdf/user-guide.pdf
python scripts/generate-faq-pdf.py                # -> docs/pdf/faq.pdf
python scripts/generate-how-i-was-built-pdf.py    # -> docs/pdf/how-i-was-built.pdf
```
