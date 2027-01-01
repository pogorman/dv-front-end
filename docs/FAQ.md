# My Work — Frequently Asked Questions

**Last Updated:** December 2026

---

## General

### What is My Work?

My Work is an internal business management tool built as a React SPA. It provides a unified interface for managing customer accounts, contacts, action items, projects, ideas, impacts, and meeting summaries -- all backed by Microsoft Dataverse.

### Who is My Work for?

My Work is built for a Microsoft technical seller who needs to track customer relationships, action items, and ideas in a single place. It's also a reference architecture and sales demo for enterprise customers evaluating React + Dataverse + Copilot Studio.

### Where is My Work hosted?

At https://www.ohgeesolutions.com/work/. It is one part of the `og-portal` site, which runs on Azure Static Web Apps with global CDN distribution and automatic SSL. Going to ohgeesolutions.com on its own opens the portal home page, not My Work.

---

## Authentication

### How do I sign in?

Click "Sign in with Microsoft" on the login page. My Work uses Azure AD (MSAL) with your organizational account. No separate credentials needed.

### Why do I have to sign in again after closing the tab?

Tokens are stored in session storage, which is cleared when the browser tab closes. This is a security choice -- open a new tab and sign in again.

### Does My Work support multiple tenants?

No. My Work is configured for a single Azure AD tenant. Multi-tenant access would require configuration changes to the MSAL setup.

---

## Data

### Where is my data stored?

All data is stored in Microsoft Dataverse (formerly Common Data Service). The app connects to the Dataverse Web API at `https://og-dv.crm.dynamics.com/api/data/v9.2`.

### What happens when I "delete" a record?

Records are deactivated (statecode set to 1), not permanently deleted. They're hidden from all lists and views but still exist in Dataverse. Notes/annotations are the exception -- those are actually deleted.

To deactivate a record, click the box icon at the end of its row in list view, or open the record and click **Deactivate** at the top of the side panel. On my board, click **...** on a task card and choose **Deactivate**. A dialog asks you to confirm each time. The message that follows has an **Undo** link, for eight seconds.

### Can I see or restore a deactivated record?

Yes. Open **deactivated** at the bottom of the sidebar. It lists every deactivated record, grouped by kind, each with a **Restore** button. Click a name to look at the record first: it opens read-only, with **Restore** at the top of the side panel.

There are two other ways back. Straight after deactivating, click **Undo** on the message. On my board, switch on **Show deactivated** and click **Restore** on a task card.

### Is there a limit to how many records I can see?

No. Lists used to stop at 100 records. Now every record is read, 500 at a time, however many there are. That goes for the record pages, Home, my board, and the Search or create box, because they all read the same lists.

### Why do pages open instantly the second time?

Each list is loaded once and kept while the app is open. When you come back to a page, the rows are shown at once, and if they are more than 30 seconds old they are refreshed quietly behind what you are looking at. Creating, changing, deactivating, or restoring a record refreshes the lists it appears in straight away.

### What does "couldn't be loaded" mean?

The app could not reach Dataverse. It used to show an empty list when that happened, which looked as if your records were gone. Now it says **The tasks couldn't be loaded** and offers **Try again**. If rows were already on the page, they stay, under a note that they couldn't be refreshed.

### Why did dates show one day early, and why were finished tasks marked overdue?

Both were bugs, and both are fixed. A task or impact date is stored as a day with no time, and Dataverse sends it as midnight UTC. The app used to convert that to local time, which in US time zones is the evening before, so every date showed one day early. Dates are now read as the calendar day they name. A task used to show red whenever its date had passed, even when it was complete. Now a date is overdue only when it is before today and the task is not complete.

### How are file attachments stored?

Files are stored as base64-encoded data in Dataverse's `annotations` table. This means large files increase the record size in Dataverse. Keep attachments reasonable in size.

---

## Home & My Board

### What is the difference between home and my board?

**Home** (`/`) opens on the tasks that need attention now: overdue, due in the next 7 days, top priority, and waiting on others. Its **Insights** tab has the figures and charts. **My board** (`/board`) shows every active task as a card, in one column for each status, with the Parking Lot bar above the columns. Both are accessible from the "overview" section of the sidebar.

### Where did the dashboard charts go?

They are on the **Insights** tab of Home. Click **Insights** next to **Today**. The four figures and the four charts (status, priority, task type, tasks by account) are all there. They count all of your active tasks, whatever the Task type filter on Today is set to.

### Why does a task show in only one list on Home?

Each open task is listed once, in the first list it fits, in this order: Overdue, Next 7 days, Top priority, Waiting on others. So a top priority task that is overdue shows under Overdue, not under Top priority. A list with nothing in it is left out.

### Why don't I see completed tasks on Home?

The Today tab lists open tasks only. Completed tasks are counted on the Insights tab. To see them, look in the Complete column on my board or on the tasks page.

### What is the parking lot?

A short list of records you want to keep in view, shown in a bar at the top of my board. Park a record with the **Park** button at the top of its side panel, with **Park** in a task card's **...** menu, or by dragging a task card onto the bar. Up to 5 records can be parked at a time, and they can be of any kind. Parked records are stored in your browser's localStorage -- they're per-browser, not per-user in Dataverse.

### Where are projects and ideas on the board?

They are no longer on the board. My board now shows tasks only, in one column for each status, and status is something only tasks have. Projects and ideas each have their own page in the sidebar: projects under "core" and ideas under "activity". You can still keep one in view: open the project or idea and click **Park**, and it shows in the parking lot at the top of the board.

### How do I change a task's status on my board?

Drag its card to another column and drop it. Or click **...** on the card and choose a status under **Move to**. The change is saved straight away. If it can't be saved, the card goes back to its column and a message tells you.

### How do I see full details for a task card?

Click the task name on the card. The task opens in the side panel with every field and its notes. Cards no longer show a tooltip when you hover over them.

### What do the colors on status and priority mean?

Status and priority each show as a small pill: a colored dot and the name. Status colors: Pondering gray, In progress blue, Pending comm. amber, On hold purple, Wrapping up cyan, Complete green. Priority colors: Low gray, Eh blue, High amber, Top priority red. High and Top priority also get a tinted background so they stand out. A date in red is overdue: it is before today and the task is not complete. The name is always shown next to the color, so you never have to go by color alone.

### Why is the priority dropdown ordered Low, Eh, High, Top Priority?

The dropdown is ordered by ascending severity so the most common choices (lower priority) appear first and the highest priority is a deliberate choice at the bottom. This order is the same in every form: the New dialogs, the side panel, and the Add dialogs on an account. The small menu that opens when you click a priority pill is the other way round, most urgent first, because there you are usually raising a priority.

### Can I switch between list and tile views?

Yes. All 8 entity pages (Tasks, Personal, Ideas, Projects, Contacts, Impacts, Accounts, Meetings) have a list/tile view toggle in the toolbar. List view shows a DataGrid; tile view shows 220px cards. Your preference for each page is saved to localStorage and persists across sessions.

### Can I reorder cards on my board?

No. Cards in a column are sorted for you: most urgent priority first, then earliest date. Dragging a card up or down within a column was removed, along with the order it used to save in your browser. To move a task up, raise its priority or bring its date forward. Records in the parking lot can still be dragged into a different order.

### How do I drag items to the Parking Lot?

Drag a task card from any column and drop it onto the Parking Lot bar above the columns. This parks the task (same as choosing **Park** from the card's **...** menu). If the bar is closed, it opens by itself when you drag a card over it. The max of 5 parked items still applies.

### How do I see personal action items on my board?

Use **Task type** at the top of the board and choose **Personal**, or **All** to see every type. The board opens on **Work** and remembers your choice.

### What happened to tile colours?

They were removed. The colored dots that appeared when you hovered over a tile are gone, and tiles are no longer tinted. The dots did two different things that looked the same: on tasks and ideas they changed the real priority in Dataverse, and on projects and parked items they only stored a color in your browser. Priority now has one place: the priority pill, which you click to change. Any priority you set on a task or an idea is still there, because it was saved in Dataverse. Colors you gave to projects or parked items are no longer shown.

### Can projects have a priority?

No. Projects don't have a priority field in Dataverse. The old tile color on a project was stored in localStorage only (`og-tile-colors`) and was visual. The app no longer reads that key.

### Can I set priority on ideas now?

Yes. Ideas now have a priority field (`tdvsp_priority`) in Dataverse, using the same values as task priority. You can set it by clicking the priority pill on the ideas page, or via the priority dropdown in the idea's side panel or the New Idea form.

### How is my board sorted?

- **Columns:** In status order -- Pondering, In progress, Pending comm., On hold, Wrapping up, Complete
- **Cards in a column:** By priority (Top priority first), then by date ascending (earliest first)
- **Parking lot:** In the order you arrange it

---

## Opening & Editing Records

### How do I open a record?

Click its name. The record opens in a side panel on the right, on top of the page you were on. It works the same from a list, a tile, Home, my board, the parking lot, and the Search or create box. Close the panel with the **X**, with **Esc**, or by clicking outside it.

### Where did the Edit button go?

It was removed, together with the pencil icon in the lists. A record no longer has a separate view mode and edit mode. Open the record and change any field right where you see it. Fewer clicks, and you can't forget to leave edit mode.

### Why is there no Save button?

Because every field saves by itself. A text or date field saves when you press **Enter** or click somewhere else. A dropdown saves when you pick a value. The top of the panel shows **Saving...** and then **Saved**. If a save fails, the field goes back to its old value and a message names the field, so what you see is always what is stored.

The forms that create a record are different. **New Task**, **New Account**, and the other New forms still have **Save** and **Cancel**, because nothing exists to save into until you confirm.

### How do I undo a change in the side panel?

While you are still in the field, press **Esc** and the old value comes back. After the field has saved, change it back by hand. There is no undo history.

### How do I create something quickly?

Press **Ctrl+K** (**Cmd+K** on a Mac) on any page, or click **Search or create** in the top bar. Type the name and choose **Create task**, **Create personal task**, or **Create idea**. The record is made at once and opens in the side panel so you can fill in the rest. A task made this way is dated today and starts in Pondering.

On my board, **Add task** at the top of a status column does the same for a task in that status: type a name and press **Enter**.

For any other kind of record, press **Ctrl+K** and choose **New meeting**, **New project**, **New account**, **New contact**, or **New impact** to open the blank form.

### What else can the Search or create box do?

It finds records and pages. Type part of a name to see matching accounts, contacts, tasks, ideas, projects, meetings, and impacts, up to eight at a time; choose one to open it. Under **Go to**, choose a page to jump there. Move with the **Up** and **Down** arrow keys, choose with **Enter**, and close with **Esc**.

### How do I change a status or priority without opening the record?

Click the status or priority pill and pick a new value from the menu. This works on tasks, personal, Home, and my board. On ideas it works for priority.

### Why can't I clear the name or the date?

Some fields must have a value: the name of any record, the date of a task or an impact, and the last name of a contact. If you empty one, the panel says so and puts the old value back.

### Can I link straight to a record?

Yes. Add `?view=<id>` to the address of any entity page and that record opens in the side panel. Add `?new=true` to open the page's New form.

### Why did creating an idea or meeting with a project fail?

It was a bug, and it is fixed. The app sent the project link with the wrong capital letters (`/tdvsp_Projects(...)` where Dataverse expects `/tdvsp_projects(...)`), so Dataverse refused the whole record.

---

## Copilot Chat

### How do I open the AI chat?

Click the rocket icon button in the bottom-right corner of any page. The first time, the chat takes a moment longer to open: its code is only downloaded when you ask for it, which makes the rest of the app open faster.

### If I close the chat, do I lose the conversation?

No. Closing the chat window hides it. Click the rocket again and the conversation is where you left it. It ends when you click the reset button, or reload or close the page.

### The chat button is covering the last row. What do I do?

Scroll down. Every page now leaves empty space at the bottom, so the last row and its buttons scroll clear of the rocket.

### Do I need to sign in separately for the chat?

No. The Copilot Studio agent requires a sign-in for every conversation, and the app answers it for you with the sign-in you already have (single sign-on), so you are not shown anything. If that ever fails you see a sign-in card in the chat with a Login button instead.

### Can the chat access my Dataverse data?

Yes. The agent reads your tasks, ideas, projects, meetings, impacts, accounts and contacts from Dataverse, and can add or change them when you ask. It asks before it changes anything, and it deactivates a record instead of deleting it. It does this through its own Dataverse tool in Copilot Studio, as you: it can read and change only what you can already read and change in Dataverse.

### The chat says "Let's get you connected first". What do I do?

That is the agent asking for your own Dataverse connection, once. Click **Open connection manager**. A Copilot Studio page opens and shows Microsoft Dataverse as connected, using the account you are signed in with. Go back to My Work: the answer arrives in the chat, or click **Retry**. You are not asked again.

### The chat says "I'm not sure how to help with that". Why?

It should not, for anything about your work. Until 31 December 2026 a setting in Copilot Studio ("Use general knowledge") was off, and the agent could not ask you a question back or answer a follow-up: it gave this reply instead. The setting is on now. Asked about something that is not your work, the agent says it only helps with My Work.

### How does the chat know what day it is for me?

The app sends your own date with every message, and the agent uses it as "today". Without that it would use the UTC date, which on a US evening is already tomorrow: a task due today would be called overdue.

### The chat said I have no tasks, but I do. Why?

That was a fault, fixed on 31 December 2026. Dataverse has a built-in table called Task, and My Work keeps its tasks in its own table. The agent had never been told which one to use, so it read the empty built-in one. Its instructions now name My Work's tables. They are in `agent/instructions.md`.

### How do I reset the chat conversation?

Click the **reset button** (circular arrow icon) in the chat header, next to the close button. This ends the current conversation and starts a fresh one with a new greeting from the bot.

### Is there a secret or key for the chat in the app?

No. The app used to carry a Direct Line secret in its JavaScript, where anyone could read it. It was removed in December 2026. The chat now asks the Copilot Studio agent's own token endpoint for a short-lived token for one conversation, and that needs no secret. What the agent will do for a caller is decided by the agent's own sign-in, set in Copilot Studio: since 31 December 2026 it requires sign-in for every conversation, and someone who has not signed in gets a sign-in card and nothing else.

### What if the chat isn't responding?

The connection may have timed out. Click the reset button to start a new conversation. If the issue persists, the Copilot Studio agent may be experiencing issues.

---

## Theme & Design

### How do I switch between dark and light mode?

Use the sun/moon toggle in the top bar. Your preference is saved to localStorage and persists across sessions.

### What font does My Work use?

Inter, loaded via Google Fonts. It's set as both the base font and monospace font in the Fluent UI theme tokens.

### What's the design language?

Calm and plain. There is one accent color, the brand blue (#4a9eff), on neutral backgrounds. Cards have subtle 1px borders instead of shadows and 8px rounded corners. Sidebar labels and the page title in the top bar are lowercase; headings inside pages are sentence case in the same font as everything else.

Color is kept for things that carry meaning: status, priority, overdue dates, and the page you are on. There are no per-page colors, no colored left borders on lists, no glass (blurred, see-through) panels, and no entrance animations.

### Why was the logo on the sign-in page hard to see?

It was drawn in blue on a blue square. It is now white on the blue square.

---

## Development

### How do I run My Work locally?

```bash
npm install
npm start
# App runs at http://localhost:3000/work/
```

No `.env` file is needed. The port is fixed at 3000, because sign-in is only registered for that address; if something else is using the port, `npm start` stops and says so.

### How do I run the tests?

```bash
npm test              # once
npm run test:watch    # again on every change
```

Tests use Vitest and Testing Library, and sit beside the code they test as `*.test.ts` or `*.test.tsx`.

### How do I deploy?

Run `npm run deploy:portal -- --push`. It runs the tests, builds, checks that the build is fit to be served from `/work`, copies it into the sibling `og-portal` repo at `public/work/`, and commits and pushes that repo. GitHub Actions there publishes the site. Leave off `-- --push` to stop after the copy and look first. The steps are described in [ARCHITECTURE.md](ARCHITECTURE.md#build-and-deploy).

Don't deploy to the old `dv-front-end` Static Web App. It is parked for rollback and no longer serves ohgeesolutions.com.

### How do I add a new entity page?

1. Define the TypeScript interface in `src/types/index.ts`
2. Add CRUD functions in `src/services/dataverseService.ts`: a list read that takes `statecode` and uses `listRequest`, a read for one record by id, and `activateXxx` beside `deactivateXxx`
3. Add the record type to `RecordType` in `src/context/RecordPanelContext.tsx`, and describe it in `src/data/records.ts`. That gives it its shared lists and Restore. Then add its deactivated list to the `lists` object in `src/pages/Deactivated.tsx`, so it shows on the Deactivated page
4. Create the page component in `src/pages/` (list, tiles, search, and the New dialog). Get the rows with `useList(lists.<name>)`
5. Create the side panel in `src/panels/`, using `useRecord(type, id)`, and add it to the `panels` map in `src/panels/RecordPanelHost.tsx`
6. Add the route in `App.tsx`
7. Add the nav item in `AppShell.tsx`
8. Update the `pageTitles` record in `AppShell.tsx`
9. Add the record type to `src/components/CommandBar.tsx` so it can be found and created with Ctrl+K

### Where are status and priority names and colors defined?

In one file, `src/utils/taskMeta.ts`. Every page, pill, board column, and chart reads from it. They used to be defined separately on each page and had drifted apart: one page said "Eh" where another said "Medium", and "Recognized" where another said "Pondering". Change a name or color there and it changes everywhere.

### What's the `tdvsp_` prefix?

That's the Dataverse publisher prefix for custom tables in this environment. All custom entities use it (e.g., `tdvsp_actionitems`, `tdvsp_ideas`).

---

## Known Limitations

- **No offline support** -- requires an active internet connection for all operations
- **Session storage tokens** -- cleared on tab close; re-auth required in new tabs
- **The chat's token endpoint is open** -- it starts a conversation for anyone who has its address, so the agent relies on its own sign-in, set in Copilot Studio, to protect what it can read and do
- **localStorage features** -- parking lot, view preferences, and the task type filters on Home and my board are per-browser, not synced across devices
- **No undo history** -- a field in the side panel saves as soon as you leave it; Esc only undoes what you are still typing
- **Very large lists are read in full** -- every record of a kind is loaded into the browser (500 at a time). That is quick for hundreds or a few thousand records; tens of thousands would need server-side search and paging
- **Small screens** -- the pages fit a phone, but the six board columns and the wide list views scroll sideways there
- **Parked records are not checked** -- if a parked record is later deleted in Dataverse, its tile stays in the parking lot until you remove it with the X
