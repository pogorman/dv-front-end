# My Work

Internal business management tool built as a React SPA that interfaces with Microsoft Dataverse via Web API. Live at **https://www.ohgeesolutions.com/work/**, hosted on Azure Static Web Apps as part of the `og-portal` site.

## Tech Stack

- **React 19** with TypeScript
- **Fluent UI v9** (@fluentui/react-components)
- **MSAL** (@azure/msal-react) for Azure AD authentication
- **React Router v7** for navigation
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

- **Dashboard** — Quick create bar (nav order), then stacked inline tile strips (parking lot, ideas, personal), then full-width work tile grid (4 per row, 108px tiles, top priority first). Clicking any action item or idea opens an inline view/edit dialog with notes timeline — no navigation away. All sorted by date (past/closest first). Collapsible right sidebar with pinned notes
- **Full CRUD** for Accounts, Contacts, Action Items, Projects, Ideas, Impacts, and Meeting Summaries — all displayed as sortable DataGrid tables with accent-colored left borders, page header icons, and colored badge pills for choice fields
- **Inline Edit** — View dialogs toggle between read-only and editable mode; edit state resets cleanly between records
- **Save Progress** — All save/update/deactivate operations show spinner and disable buttons to prevent double-submissions
- **Parking Lot** — Bookmark any dashboard item for quick access in a lime green inline tile strip (localStorage, max 5)
- **Soft Delete** — All entities use deactivation (statecode=1) instead of hard deletion; trash icon on dashboard items shows "Are you sure?" confirmation dialog
- **Account View** with 3-column related records layout (contacts, tasks, ideas, impacts, summaries, notes)
- **Notes & Attachments** on Accounts, Action Items, Ideas, and Projects with file upload and pinning to dashboard
- **Copilot Chat** — floating rocket icon (bottom-right) opens AI assistant connected to Copilot Studio via SSO
- **Dark/Light Theme** toggle with system preference detection and localStorage persistence
- **Collapsible Sidebar** navigation organized into sections with Fluent UI icons (all labels lowercase)
- **Page Title Icons** — each page's top bar shows its accent-colored Fluent UI icon next to the title
- **About this site** page with app and platform info

## Project Structure

```
src/
├── auth/           # MSAL configuration
├── components/     # AppShell, CopilotChat, NotesTimeline
├── context/        # ThemeContext (dark/light mode)
├── pages/          # Route pages (Dashboard, Accounts, Contacts, etc.)
├── services/       # dataverseService.ts (Dataverse Web API layer)
├── types/          # TypeScript interfaces
└── utils/          # formatDate, pinnedNotes, parkingLot helpers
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
