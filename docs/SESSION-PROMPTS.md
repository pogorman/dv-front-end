# UI Improvement Prompts — Session Reference

Prompts from two sessions. Adapt entity names, field names, and table prefixes for your target app.

- **Prompts 1 to 8** are from the session that added tile color-coding, priority dots, and new Dataverse fields.
- **Prompts 9 and 10** are from the December 2026 session that reviewed the app, fixed bugs, and redesigned the UI.

The redesign removed tile colors and the color dots, so what prompts 1 to 3 and 6 to 8 built is no longer in the app; priority is now changed by clicking the priority pill. It also removed the dashboard's quick create dialogs that prompt 5 changed. The fields added by prompt 4 are still there. The prompts are kept because they still show how to ask for that kind of change.

---

## 1. Tile Color-Coding

> give me the ability to color code tiles, light blue, light orange, light red

**What it does:** Adds small colored dots to tile views. Hover over a tile to reveal dots in the top-right corner. Click a dot to tint the tile background. Stored in localStorage.

---

## 2. Add Color Dots to Dashboard Tiles Too

> perfect but need those on dashboard tiles too

**What it does:** Extends the tile color picker to dashboard column items (not just entity page tile views).

---

## 3. Scope Colors to Specific Entities

> only ideas, projects, and action items need the colors. you can remove them from the other tables.

**What it does:** Removes color-coding from entity pages that don't need it (e.g., Accounts, Contacts, Impacts, Meeting Summaries).

---

## 4. Add New Lookup and Choice Fields

> need to add some new fields to the new, edit, and view forms for ideas. idea now has project lookup to the projects table. it also has a priority (task priority choice list) and meeting summaries have a project lookup now too. i put a customizations.xml file in a new folder named inbox... you should be able to get exact schema names there

**What it does:** Adds new Dataverse fields to the TypeScript types, service layer (OData queries, create/update functions), and all form dialogs (new, view, edit). Uses the customizations.xml as the source of truth for schema names and navigation properties.

---

## 5. Sync Quick Create Forms with Entity Page Forms

> the quick create forms need to match the other forms launched from the table views

**What it does:** Adds the same new fields (Priority, Project dropdowns) to the dashboard's quick create dialogs so they match the full forms on the entity pages.

---

## 6. Add Personal Page Colors

> personal tasks need the colors too

**What it does:** Extends tile color-coding to the Personal page (which shows the same action items as Tasks, filtered to personal type).

---

## 7. Expand the Color Spectrum

> add 2 more dots in the color spectrum. an empty dot on the far left so i can reset it, and a darker red dot on the far right.

**What it does:** Adds a clear/reset dot (hollow circle) on the left and a dark red dot on the right. Full spectrum: clear, blue, orange, red, dark red.

---

## 8. Color Dots = Priority (the big one)

> here's the big one. those color dots should not only change the color of the tile, they should set the priority of the item, e.g. "eh..", "low..", "high..", "top..."... and when one is selected you should update the record w the appropriate priority immediately.

**What it does:** Maps each color dot to a priority value. Clicking a dot immediately PATCHes the record's priority field in the backend and refreshes the data. The tile background color is now derived from the item's priority, not localStorage. Entities without a priority field (e.g., Projects) keep localStorage-based colors.

**Color-to-priority mapping:**
| Dot | Color | Priority |
|-----|-------|----------|
| (empty) | clear | no priority |
| blue | light blue | Low |
| orange | light orange | Eh |
| red | light red | High |
| dark red | darker red | Top Priority |

---

## 9. Review the App and Ask for Suggestions

> check out this app. it was built using an older model and i want to make it more modern and improve the ux. ... what are your top 5-10 suggestions on how to make this app better?

**What it does:** Asks for a review before anything is changed. The model read the code and used the live app, then answered with a short list of bugs and nine suggestions, ordered by how much each would help the user. No code was changed at this step. (The "..." marks a part of the prompt left out here because it was about a different job.)

**The nine suggestions:**
| # | Suggestion |
|---|------------|
| 1 | Open on what's next, not charts |
| 2 | Make the board a real board, with status columns |
| 3 | Edit in place, in a side panel whose fields save as you change them |
| 4 | Calm the look: one accent color, larger text, plain labels |
| 5 | One search-and-create bar on Ctrl+K |
| 6 | Fix the chat |
| 7 | Make data feel instant and safe |
| 8 | Keyboard and small screens |
| 9 | Refresh the foundation |

---

## 10. Do the Bug Fixes and the First Five Suggestions

> do the bug fixes and the first five suggestions

**What it does:** Fixes the bugs the review found, then rebuilds the UI around suggestions 1 to 5. Home opens on a Today tab (Overdue, Next 7 days, Top priority, Waiting on others) with the charts on an Insights tab. My Board becomes a status board for tasks. Records open in a side panel where each field saves on its own. The look drops to one accent color, with no glass, tile colors, or animations. Ctrl+K opens one bar to find a record, go to a page, or create a task or an idea.

**Why the two prompts work together:** The first prompt returns a numbered list, so the second can be one line that picks from it. Before building, the model listed the calls it was making (bug fixes ship first, the charts move instead of being deleted, projects and ideas leave the board, the New dialogs stay) so that any of them could be stopped.
