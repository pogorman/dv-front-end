# My Work

Internal business management tool built as a React SPA that interfaces with Microsoft Dataverse via Web API. Live at **https://www.ohgeesolutions.com/work/**, hosted on Azure Static Web Apps as part of the `og-portal` site.

## Tech Stack

- **React 19** with TypeScript
- **Fluent UI v9** (@fluentui/react-components)
- **MSAL** (@azure/msal-react) for Azure AD authentication
- **React Router v7** for navigation
- **Recharts** for dashboard charts and **Framer Motion** for entrance animations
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

- **Dashboard** (`/`) — Insights computed from your action items: four KPI cards (total, completion rate, in progress, high/top priority) and four charts (status, priority, task type, items by account), with a quick create bar that opens the matching page
- **My Board** (`/board`) — Kanban-style workspace with three columns (Work, Projects, Ideas) under a collapsible Parking Lot bar. The Work column switches between work, personal, learning, and all. Drag to reorder or park, switch any column between active and inactive records, and view, edit, or create records without leaving the page
- **Full CRUD** for Accounts, Contacts, Action Items, Projects, Ideas, Impacts, and Meeting Summaries — each page has a sortable list view and a tile view, and remembers which one you used
- **Inline Edit** — View dialogs toggle between read-only and editable mode; edit state resets cleanly between records
- **Save Progress** — All save/update/deactivate operations show spinner and disable buttons to prevent double-submissions
- **Parking Lot** — Bookmark up to 5 board items for quick access in a lime green bar above the columns (localStorage)
- **Priority Colors** — Colored dots on task and idea tiles set the priority in Dataverse; on projects and parked items they are a visual label only (localStorage)
- **Soft Delete** — Records are deactivated (statecode=1) instead of deleted. My Board asks "Are you sure?" first; the other pages deactivate straight away. Notes are the exception and are permanently deleted
- **Account View** with 3-column related records layout (contacts, tasks, ideas, impacts, summaries, notes)
- **Notes & Attachments** on Accounts, Action Items, Ideas, and Projects with file upload and download
- **Copilot Chat** — floating rocket icon (bottom-right) opens AI assistant connected to Copilot Studio via SSO
- **Dark/Light Theme** toggle with system preference detection and localStorage persistence
- **Collapsible Sidebar** navigation organized into sections with Fluent UI icons (all labels lowercase)
- **Page Title Icons** — each page's top bar shows its accent-colored Fluent UI icon next to the title
- **About this site** page with app and platform info

## Project Structure

```
src/
├── auth/           # MSAL configuration
├── components/     # AppShell, CopilotChat, NotesTimeline, TileColorPicker
├── context/        # ThemeContext (dark/light mode), NotificationContext (toasts)
├── pages/          # Route pages (Dashboard, MyBoard, Accounts, etc.)
├── services/       # dataverseService.ts (Dataverse Web API layer)
├── types/          # TypeScript interfaces
└── utils/          # formatDate, parkingLot, tileColors helpers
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
- **[docs/USER-GUIDE.md](docs/USER-GUIDE.md)** — End-user guide for navigation, dashboard, CRUD, notes, theme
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
