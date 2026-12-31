"""
Generate user-guide.pdf from hardcoded content.
The content mirrors docs/USER-GUIDE.md: when one changes, update the other.
Uses fpdf2 -- no external dependencies beyond what's already installed.

Usage: python scripts/generate-user-guide-pdf.py
Output: docs/pdf/user-guide.pdf
"""

from fpdf import FPDF
import os


def sanitize_text(text):
    """Replace Unicode characters that Helvetica cannot render."""
    return (
        text
        .replace("\u2014", "--")    # em dash
        .replace("\u2013", "-")     # en dash
        .replace("\u2018", "'")     # left single quote
        .replace("\u2019", "'")     # right single quote
        .replace("\u201c", '"')     # left double quote
        .replace("\u201d", '"')     # right double quote
        .replace("\u2026", "...")   # ellipsis
        .replace("\u2192", "->")   # right arrow
        .replace("\u2022", "-")    # bullet
        .replace("\u2003", " ")    # em space
    )


# -- Color palette (My Work brand) ---------------------------------------------
BRAND   = (74, 158, 255)
NAVY    = (10, 14, 24)
ACCENT  = (74, 158, 255)
DARK    = (40, 40, 40)
MED     = (90, 90, 90)
LIGHT   = (130, 130, 130)
WHITE   = (255, 255, 255)
ROW_ALT = (241, 245, 249)
ROW_WHT = (255, 255, 255)
TABLE_HEADER_BG = (15, 20, 35)
TABLE_HEADER_FG = (255, 255, 255)
DIVIDER = (200, 210, 220)
GRAY_BG = (248, 249, 250)
CODE_BG = (243, 244, 246)
CODE_BORDER = (220, 220, 220)
QUOTE_BG = (248, 249, 252)
QUOTE_BORDER = (74, 158, 255)

RED     = (248, 113, 113)
PURPLE  = (167, 139, 250)
AMBER   = (245, 158, 11)
CYAN    = (34, 211, 238)
GREEN   = (61, 214, 140)
LIME    = (132, 204, 22)


class UserGuidePDF(FPDF):
    def __init__(self):
        super().__init__(orientation="P", unit="mm", format="Letter")
        self.set_auto_page_break(auto=True, margin=25)

    def header(self):
        if self.page_no() == 1:
            return
        self.set_font("Helvetica", "I", 8)
        self.set_text_color(*LIGHT)
        self.cell(0, 6, sanitize_text("My Work -- User Guide"), align="L")
        self.cell(0, 6, f"Page {self.page_no()}", align="R", new_x="LMARGIN", new_y="NEXT")
        self.set_draw_color(*DIVIDER)
        self.line(self.l_margin, self.get_y(), self.w - self.r_margin, self.get_y())
        self.ln(4)

    def footer(self):
        if self.page_no() == 1:
            return
        self.set_y(-18)
        self.set_draw_color(*DIVIDER)
        self.line(self.l_margin, self.get_y(), self.w - self.r_margin, self.get_y())
        self.set_font("Helvetica", "", 7)
        self.set_text_color(*LIGHT)
        self.ln(3)
        self.cell(0, 4, sanitize_text("Confidential | December 2026"), align="C")

    # -- Helpers --------------------------------------------------------------
    def section_title(self, text, keep=35):
        if self.will_page_break(keep):
            self.add_page()
        self.ln(4)
        self.set_font("Helvetica", "B", 15)
        self.set_text_color(*NAVY)
        self.cell(0, 9, sanitize_text(text), new_x="LMARGIN", new_y="NEXT")
        self.set_draw_color(*ACCENT)
        self.set_line_width(0.6)
        self.line(self.l_margin, self.get_y(), self.l_margin + 50, self.get_y())
        self.set_line_width(0.2)
        self.ln(5)

    def subsection_title(self, text, keep=22):
        if self.will_page_break(keep):
            self.add_page()
        self.ln(2)
        self.set_font("Helvetica", "B", 11)
        self.set_text_color(*ACCENT)
        self.cell(0, 7, sanitize_text(text), new_x="LMARGIN", new_y="NEXT")
        self.ln(1)

    def body_text(self, text, bold_lead=None):
        text = sanitize_text(text)
        if bold_lead:
            self.set_font("Helvetica", "B", 9.5)
            self.set_text_color(*DARK)
            self.write(5.5, sanitize_text(bold_lead) + " ")
            self.set_font("Helvetica", "", 9.5)
            self.write(5.5, text)
            self.ln(7.5)
            return
        self.set_font("Helvetica", "", 9.5)
        self.set_text_color(*DARK)
        self.multi_cell(0, 5.5, text)
        self.ln(2)

    def keep_item_together(self, text, left):
        """Start a new page if a list item would not fit on this one."""
        height = self.multi_cell(self.w - self.r_margin - left, 5.5, sanitize_text(text),
                                 dry_run=True, output="HEIGHT")
        if self.will_page_break(height):
            self.add_page()

    def bullet(self, text, bold_lead=None, indent=8):
        text = sanitize_text(text)
        x = self.get_x()
        self.set_x(x + indent)
        self.set_font("Helvetica", "", 9.5)
        self.set_text_color(*MED)
        dash_w = self.get_string_width("- ")
        self.keep_item_together(f"{bold_lead or ''} {text}", x + indent + dash_w)
        self.set_x(x + indent)
        self.write(5.5, "- ")
        old_l = self.l_margin
        self.l_margin = x + indent + dash_w
        if bold_lead:
            self.set_font("Helvetica", "B", 9.5)
            self.set_text_color(*DARK)
            self.write(5.5, sanitize_text(bold_lead) + " ")
        self.set_font("Helvetica", "", 9.5)
        self.set_text_color(*DARK)
        self.write(5.5, text)
        self.l_margin = old_l
        self.ln(6.5)

    def numbered_item(self, number, text, bold_lead=None, indent=8):
        x = self.get_x()
        self.set_x(x + indent)
        self.set_font("Helvetica", "B", 9.5)
        self.set_text_color(*ACCENT)
        num_str = f"{number}. "
        num_w = self.get_string_width(num_str)
        self.keep_item_together(f"{bold_lead or ''} {text}", x + indent + num_w)
        self.set_x(x + indent)
        self.write(5.5, num_str)
        old_l = self.l_margin
        self.l_margin = x + indent + num_w
        if bold_lead:
            self.set_text_color(*DARK)
            self.write(5.5, sanitize_text(bold_lead) + " ")
        self.set_font("Helvetica", "", 9.5)
        self.set_text_color(*DARK)
        self.write(5.5, sanitize_text(text))
        self.l_margin = old_l
        self.ln(6.5)

    def styled_table(self, headers, rows, col_widths, row_height=6, font_size=7.5):
        """Draw a table, wrapping long cells and repeating the header after a page break."""
        line_h = 4
        self.set_font("Helvetica", "", font_size)
        wrapped = [
            [self.multi_cell(w, line_h, sanitize_text(v), dry_run=True, output="LINES")
             for v, w in zip(row, col_widths)]
            for row in rows
        ]
        heights = []
        for cells in wrapped:
            lines = max(len(c) for c in cells)
            heights.append(row_height if lines == 1 else lines * line_h + 2)
        aligns = ["L" if i == 0 or any(len(r[i]) > 1 for r in wrapped) else "C"
                  for i in range(len(headers))]

        def draw_header():
            self.set_font("Helvetica", "B", font_size)
            self.set_fill_color(*TABLE_HEADER_BG)
            self.set_text_color(*TABLE_HEADER_FG)
            for i, h in enumerate(headers):
                self.cell(col_widths[i], row_height + 1, sanitize_text(h), border=0, align="C", fill=True)
            self.ln()

        if self.will_page_break(row_height + 1 + heights[0]):
            self.add_page()
        draw_header()
        for r_idx, cells in enumerate(wrapped):
            height = heights[r_idx]
            if self.will_page_break(height):
                self.add_page()
                draw_header()
            self.set_font("Helvetica", "", font_size)
            self.set_text_color(*DARK)
            self.set_fill_color(*(ROW_ALT if r_idx % 2 == 0 else ROW_WHT))
            x, y = self.l_margin, self.get_y()
            for i, lines in enumerate(cells):
                self.rect(x, y, col_widths[i], height, "F")
                top = y + (height - len(lines) * line_h) / 2
                for n, line in enumerate(lines):
                    self.set_xy(x, top + n * line_h)
                    self.cell(col_widths[i], line_h, line, align=aligns[i])
                x += col_widths[i]
            self.set_xy(self.l_margin, y + height)

    def callout_box(self, title, text, height=None):
        pad = 5
        box_w = self.w - self.l_margin - self.r_margin
        inner_w = box_w - pad * 2
        self.set_font("Helvetica", "B", 11)
        title_h = 7
        self.set_font("Helvetica", "", 10)
        body_h = self.multi_cell(inner_w, 6, sanitize_text(text), dry_run=True, output="HEIGHT")
        total_h = height or (pad + title_h + 2 + body_h + pad)
        self.set_fill_color(*GRAY_BG)
        self.set_draw_color(*ACCENT)
        box_y = self.get_y()
        self.rect(self.l_margin, box_y, box_w, total_h, "FD")
        self.set_xy(self.l_margin + pad, box_y + pad)
        self.set_font("Helvetica", "B", 11)
        self.set_text_color(*NAVY)
        self.cell(0, title_h, sanitize_text(title))
        self.set_xy(self.l_margin + pad, box_y + pad + title_h + 2)
        self.set_font("Helvetica", "", 10)
        self.set_text_color(*DARK)
        self.multi_cell(inner_w, 6, sanitize_text(text))
        self.set_y(box_y + total_h + 4)

    def blockquote(self, text):
        text = sanitize_text(text)
        y_start = self.get_y()
        self.set_x(self.l_margin + 6)
        self.set_font("Helvetica", "I", 9)
        self.set_text_color(*MED)
        cell_w = self.w - self.l_margin - self.r_margin - 12
        self.multi_cell(cell_w, 5, text)
        y_end = self.get_y()
        self.set_draw_color(*QUOTE_BORDER)
        self.set_line_width(0.8)
        self.line(self.l_margin + 3, y_start, self.l_margin + 3, y_end)
        self.set_line_width(0.2)
        self.ln(2)

    def horizontal_rule(self):
        self.ln(2)
        self.set_draw_color(*DIVIDER)
        self.line(self.l_margin, self.get_y(), self.w - self.r_margin, self.get_y())
        self.ln(4)


def build_pdf():
    pdf = UserGuidePDF()
    pdf.set_margins(20, 20, 20)

    # ====================================================================
    # COVER PAGE
    # ====================================================================
    pdf.add_page()
    pdf.set_fill_color(*NAVY)
    pdf.rect(0, 0, pdf.w, 100, "F")

    pdf.set_y(30)
    pdf.set_font("Helvetica", "B", 36)
    pdf.set_text_color(*WHITE)
    pdf.cell(0, 16, "My Work", align="C", new_x="LMARGIN", new_y="NEXT")

    pdf.set_font("Helvetica", "", 16)
    pdf.set_text_color(*BRAND)
    pdf.cell(0, 10, "User Guide", align="C", new_x="LMARGIN", new_y="NEXT")

    pdf.set_y(70)
    pdf.set_draw_color(*BRAND)
    pdf.set_line_width(0.4)
    pdf.line(pdf.w * 0.3, pdf.get_y(), pdf.w * 0.7, pdf.get_y())
    pdf.set_line_width(0.2)

    pdf.set_y(78)
    pdf.set_font("Helvetica", "", 11)
    pdf.set_text_color(160, 185, 210)
    pdf.cell(0, 7, "December 2026", align="C", new_x="LMARGIN", new_y="NEXT")

    pdf.set_y(110)
    pdf.set_font("Helvetica", "", 10)
    pdf.set_text_color(*MED)
    pdf.multi_cell(0, 6.5, sanitize_text(
        "How to use My Work -- your internal business management tool for "
        "accounts, contacts, tasks, ideas, impacts, projects, and meeting summaries."
    ), align="C")

    # ====================================================================
    # GETTING STARTED
    # ====================================================================
    pdf.add_page()
    pdf.section_title("1. Getting Started")

    pdf.numbered_item(1, "Go to https://www.ohgeesolutions.com/work/ in your browser")
    pdf.numbered_item(2, 'Click "Sign in with Microsoft" and authenticate with your organizational account')
    pdf.numbered_item(3, "You will land on the Dashboard showing an overview of your data")

    pdf.callout_box(
        "Tip",
        "My Work uses your Azure AD credentials -- no separate account needed. "
        "Your session persists until you close the browser tab."
    )

    # ====================================================================
    # NAVIGATION
    # ====================================================================
    pdf.section_title("2. Navigation")

    pdf.body_text(
        "The sidebar (left) organizes pages into sections. Click the chevron at the top to "
        "collapse/expand it. The current page is highlighted in blue."
    )
    pdf.styled_table(
        ["Section", "Pages", "Icon"],
        [
            ["insights", "dashboard, my board", "Home, Grid"],
            ["activity", "tasks, personal, ideas, meetings", "CheckboxChecked, Sparkle, LightbulbFilament, PeopleTeam"],
            ["core", "accounts, contacts, projects", "Building, Person, Briefcase"],
            ["capture", "impacts", "Flash"],
            ["(Bottom)", "about this site", "Info"],
        ],
        [25, 58, 87],
    )
    pdf.ln(3)
    pdf.body_text("At the bottom of the sidebar you'll find your avatar, name, and a Sign out button.")

    # ====================================================================
    # DASHBOARD (ANALYTICS)
    # ====================================================================
    pdf.section_title("3. Dashboard (Analytics)")

    pdf.body_text(
        "The dashboard (/) is your home page, showing insights and analytics computed from your "
        "action items."
    )

    pdf.subsection_title("Quick Create Bar")
    pdf.body_text(
        "The top bar has pill-style buttons for creating any record type: work, personal, "
        "learning, idea, meeting, project, account, or contact. Clicking a button navigates to "
        "the corresponding entity page with the new record dialog pre-opened. The work, personal, "
        "and learning buttons each pre-set the task type."
    )

    pdf.subsection_title("KPI Cards")
    pdf.body_text(
        "Four cards across the top summarize your data at a glance: Total Items (all action "
        "items), Completion Rate (percentage complete), In Progress (actively being worked), and "
        "High/Top Priority (items needing attention). Each card has an accent-colored icon badge."
    )

    pdf.subsection_title("Charts")
    pdf.body_text("Below the KPIs, four chart panels visualize your data:")
    pdf.bullet(
        "-- SVG donut chart showing action items by workflow status (Recognized, In Progress, "
        "Pending Comm., On Hold, Wrapping Up, Complete) with a legend",
        bold_lead="Status Breakdown"
    )
    pdf.bullet(
        "-- Horizontal bar chart by priority level (Low, Eh, Top Priority, High) with a summary "
        "line for High + Top Priority",
        bold_lead="Priority Distribution"
    )
    pdf.bullet(
        "-- Stacked proportional bar plus individual breakdown bars for Personal, Work, and "
        "Learning items with percentage labels",
        bold_lead="Task Types"
    )
    pdf.bullet(
        "-- Horizontal bar chart showing top 8 accounts by action item count",
        bold_lead="Items by Account"
    )

    # ====================================================================
    # MY BOARD
    # ====================================================================
    pdf.section_title("4. My Board")

    pdf.body_text(
        "My Board (/board) is your kanban-style workspace. Everything is visible at a glance, and "
        "most actions can be performed without leaving the page."
    )

    pdf.subsection_title("Quick Create Bar")
    pdf.body_text(
        "The top bar has pill-style buttons for creating any record type: task, personal, "
        "learning, idea, meeting, account, contact, project, or impact. The "
        "task/personal/learning buttons each pre-set the task type. Click a button, fill the "
        "inline form, and save -- you stay on the board the whole time. Save buttons show a "
        "spinner and disable while saving to prevent duplicates."
    )

    pdf.subsection_title("Parking Lot")
    pdf.body_text(
        "A horizontal collapsible bar (lime green accent, car icon) spanning above the three "
        'columns. Bookmark any item from the board to "park" it here for quick access. Up to 5 '
        "items can be parked and they display as 200px-wide tiles flowing horizontally. Click an "
        "action item or idea tile to open its view dialog inline; other entity types navigate to "
        "their list page. Click X to remove an item. You can also drag items from the Work, "
        "Projects, or Ideas columns directly into the Parking Lot. Click the chevron (up/down) on "
        "the left to collapse or expand the bar. When collapsed, it auto-expands if you drag an "
        "item over it. The collapsed/expanded state is remembered across sessions."
    )

    pdf.subsection_title("Work Column")
    pdf.body_text(
        "The widest column (flex: 2) showing action items filtered by type. Each card shows name, "
        "date, account, and colored pill badges for priority and status. Click to open the "
        "view/edit dialog inline. A small w/p/l/a toggle in the column header lets you switch "
        "between work (red accent), personal (cyan accent), learning (purple accent), and all "
        "(blue accent) action items."
    )

    pdf.subsection_title("Projects Column")
    pdf.body_text(
        "Blue-accented column listing all projects with name and account. Click to open the "
        "view/edit dialog inline on the board (with notes timeline). Each project tile has park "
        "(car) and deactivate (trash) action buttons, same as work items and ideas."
    )

    pdf.subsection_title("Ideas Column")
    pdf.body_text(
        "Purple-accented column listing all ideas with name, category badge, and account. Click "
        "to open the view/edit dialog inline."
    )

    pdf.subsection_title("Active / Inactive Toggle")
    pdf.body_text(
        'Each column header (work, projects, ideas) has a small A/I toggle pill. By default, "A" '
        'is selected showing active records. Click "I" to view inactive (deactivated) records '
        "instead. This lets you review items you've previously deactivated without leaving the "
        "board."
    )

    pdf.subsection_title("Drag-and-Drop")
    pdf.body_text("Board columns support drag-and-drop:")
    pdf.bullet(
        "Drag any item from the Work, Projects, or Ideas columns into the Parking Lot bar to "
        "bookmark it. The bar auto-expands if it's collapsed.",
        bold_lead="Drag to park:"
    )
    pdf.bullet(
        "Drag items up or down within any column to customize their order. Your custom order is "
        "saved to localStorage and persists across sessions.",
        bold_lead="Reorder within a column:"
    )

    pdf.subsection_title("Tile Tooltips")
    pdf.body_text(
        "Hover over any board tile (work, projects, or parking lot) for about half a second and a "
        "rich tooltip appears with an arrow showing the full details that get truncated on the "
        "small tiles. Work tile tooltips show the full name, description, date, account, status, "
        "and priority. Project tile tooltips show name, description, and account. Parking lot "
        "tile tooltips show the full name and entity type."
    )

    pdf.subsection_title("Priority Dots (Tile Color-Coding)")
    pdf.body_text(
        "Hover over any tile on the board (work, ideas, projects, parking lot) and colored dots "
        "appear in the top-right corner. Click a dot to set a visual priority color:"
    )
    pdf.bullet("(empty circle) -- remove the color", bold_lead="Clear")
    pdf.bullet("-- Low priority", bold_lead="Blue")
    pdf.bullet("-- Eh priority", bold_lead="Orange")
    pdf.bullet("-- High priority", bold_lead="Red")
    pdf.bullet("-- Top priority", bold_lead="Dark Red")
    pdf.body_text(
        "For work items and ideas, this actually updates the priority field in Dataverse. For "
        "projects and parking lot items, the color is visual-only and stored in your browser. "
        "Priority dots also appear on tile views of the Tasks, Ideas, Personal, and Projects "
        "entity pages."
    )

    # ====================================================================
    # WORKING WITH RECORDS
    # ====================================================================
    pdf.section_title("5. Working with Records")

    pdf.subsection_title("Creating a Record")
    pdf.body_text("", bold_lead="From any entity page:")
    pdf.numbered_item(1, "Navigate to the page (e.g., tasks)")
    pdf.numbered_item(2, 'Click the "New" button in the top-right')
    pdf.numbered_item(3, "Fill in the form fields and click Save")
    pdf.body_text("", bold_lead="From the dashboard or my board:")
    pdf.bullet(
        "Use the quick create bar at the top -- on the dashboard, buttons navigate to the entity "
        "page with the new dialog open; on my board, inline forms open directly"
    )

    pdf.subsection_title("Viewing a Record")
    pdf.body_text(
        "Click the name of any record (shown as a blue link) to open its view dialog. View "
        "dialogs show all details plus related records where applicable."
    )

    pdf.subsection_title("Editing a Record")
    pdf.numbered_item(1, "Open the view dialog by clicking the record name")
    pdf.numbered_item(2, "Click Edit -- fields switch inline from read-only to editable")
    pdf.numbered_item(3, "Modify the fields and click Save (button disables with a spinner while saving)")
    pdf.numbered_item(4, "Click Cancel to discard changes and return to view mode")

    pdf.subsection_title("Deactivating a Record")
    pdf.bullet("Click the trash icon in the list actions or on my board tiles")
    pdf.bullet("Confirm the deactivation in the dialog")
    pdf.bullet("Records are deactivated (hidden from lists) rather than permanently deleted")

    # ====================================================================
    # ENTITY PAGES
    # ====================================================================
    pdf.section_title("6. Entity Pages")

    pdf.body_text(
        "All 8 entity pages have a list/tile view toggle in the toolbar switching between a "
        "DataGrid (list) and 220px tile cards. Your preference is persisted to localStorage per "
        "page."
    )

    pdf.subsection_title("Accounts")
    pdf.body_text(
        "Track customer accounts with optional parent account relationships. The view dialog "
        "shows a 3-column layout with all related records: contacts, action items, ideas, "
        "impacts, meeting summaries, and a notes timeline."
    )

    pdf.subsection_title("Contacts")
    pdf.body_text(
        "Manage contact records linked to accounts. The view dialog shows contact details plus "
        "related ideas."
    )

    pdf.subsection_title("Tasks (Action Items)")
    pdf.body_text(
        "Task management with status, priority, and type tracking. Supports "
        "work/personal/learning categorization. The view dialog shows details plus a notes "
        "timeline."
    )
    pdf.body_text(
        "A Work/Personal/Learning/All dropdown (defaults to Work) filters action items by task "
        "type.",
        bold_lead="Filter:"
    )
    pdf.body_text(
        "Recognized/Pondering -> In Progress -> Pending Communication -> On Hold -> Wrapping Up "
        "-> Complete",
        bold_lead="Status workflow:"
    )
    pdf.body_text(
        "Low... but on deck for sure | Eh... Get to it when you can | High... next in line after "
        "top priority... | Top priority... no kidding!",
        bold_lead="Priority options (dropdown order):"
    )

    pdf.subsection_title("Personal")
    pdf.body_text(
        "Dedicated page for personal action items (task type = Personal). Features a page header "
        "with Sparkle icon and a search box for filtering by name. Click New Personal Task to add "
        "one; the type is set for you. The view/edit dialog includes a notes timeline."
    )

    pdf.subsection_title("Ideas")
    pdf.body_text(
        "Idea pipeline with technology categorization (Copilot Studio, Canvas Apps, Model-Driven "
        "Apps, Power Automate, Power Pages, Azure, AI General, App General, Other), priority "
        "setting, and optional project association. View dialog shows details plus a notes "
        "timeline."
    )

    pdf.subsection_title("Projects")
    pdf.body_text("Project tracking linked to accounts. View dialog shows details plus a notes timeline.")

    pdf.subsection_title("Impacts")
    pdf.body_text(
        "Track business impacts with date and account association. Simple view dialog without "
        "notes."
    )

    pdf.subsection_title("Meeting Summaries")
    pdf.body_text(
        "Meeting documentation with extended text support (5000 char max) and optional project "
        "association. Wider dialog to accommodate summary text."
    )

    # ====================================================================
    # NOTES & ATTACHMENTS
    # ====================================================================
    pdf.section_title("7. Notes & Attachments")

    pdf.body_text("Notes are available on accounts, action items, ideas, and projects.")
    pdf.numbered_item(1, "Open a record's view dialog to see its Notes Timeline (right column)")
    pdf.numbered_item(2, "Type a note and click Add Note")
    pdf.numbered_item(3, "Click Attach to add a file (stored as base64 in Dataverse)")
    pdf.numbered_item(4, "Click the download icon on an attached file to download it")
    pdf.numbered_item(5, "Click the delete icon to permanently remove a note")

    # ====================================================================
    # THEME TOGGLE
    # ====================================================================
    pdf.section_title("8. Theme Toggle")

    pdf.body_text(
        "Use the sun/moon toggle in the top bar to switch between light and dark mode. Your "
        "preference is saved and persists across sessions. On first visit, the app respects your "
        "system preference."
    )

    # ====================================================================
    # COPILOT ASSISTANT
    # ====================================================================
    pdf.section_title("9. Copilot Assistant")

    pdf.body_text(
        "Click the rocket icon button (bottom-right corner) to open the AI chat panel. The "
        "assistant connects via SSO -- no additional sign-in needed. Close and reopen the panel "
        "to continue the same conversation. The chat adapts to your current theme."
    )
    pdf.body_text(
        "Click the reset button (circular arrow icon) in the chat header to clear the current "
        "conversation and start fresh. This tears down the Direct Line connection and establishes "
        "a new one.",
        bold_lead="Reset conversation:"
    )

    # ====================================================================
    # TIPS
    # ====================================================================
    pdf.section_title("10. Tips")

    pdf.bullet(
        "Use the sidebar to jump between pages. Collapsed mode shows icons with tooltips.",
        bold_lead="Quick navigation:"
    )
    pdf.bullet(
        "All entity pages support ?new=true in the URL to auto-open the create dialog.",
        bold_lead="Keyboard shortcut:"
    )
    pdf.bullet(
        "Tasks, Ideas, and Projects support ?view=<id> to link directly to a specific record's "
        "view dialog.",
        bold_lead="Deep links:"
    )
    pdf.bullet(
        "Bookmark frequently-referenced items from my board columns for quick access (max 5).",
        bold_lead="Parking lot:"
    )

    # ====================================================================
    # OUTPUT
    # ====================================================================
    out_dir = os.path.join(os.path.dirname(__file__), "..", "docs", "pdf")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, "user-guide.pdf")
    pdf.output(out_path)
    print(f"PDF generated: {os.path.abspath(out_path)}")


if __name__ == "__main__":
    build_pdf()
