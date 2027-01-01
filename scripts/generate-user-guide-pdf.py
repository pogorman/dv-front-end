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
        """Draw a table, wrapping long cells.

        A table that fits on one page is never split: it moves to the next page whole.
        A longer one continues without a second header row, so the PDF has the same
        words as the markdown.
        """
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

        total = row_height + 1 + sum(heights)
        page_room = self.h - self.t_margin - self.b_margin - 12
        if self.will_page_break(total if total <= page_room else row_height + 1 + heights[0]):
            self.add_page()
        draw_header()
        for r_idx, cells in enumerate(wrapped):
            height = heights[r_idx]
            if self.will_page_break(height):
                self.add_page()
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
    pdf.section_title("Getting Started")

    pdf.numbered_item(1, "Go to https://www.ohgeesolutions.com/work/ in your browser")
    pdf.numbered_item(
        2,
        'Click "Sign in with Microsoft" and authenticate with your organizational account'
    )
    pdf.numbered_item(
        3,
        "You will land on home, which lists the tasks that need your attention first"
    )
    pdf.callout_box(
        "Tip",
        "My Work uses your Azure AD credentials -- no separate account needed. Your session "
        "persists until you close the browser tab."
    )

    # ====================================================================
    # NAVIGATION
    # ====================================================================
    pdf.section_title("Navigation")

    pdf.body_text(
        "The sidebar (left) organizes pages into sections. Click the arrow at the top to "
        "collapse it, and the menu icon to open it again. The current page is highlighted "
        "in blue."
    )
    pdf.body_text(
        "the sidebar starts closed, showing only its icons. Tap the menu icon to open it "
        "over the page. It closes by itself when you choose a page, and also when you tap "
        "outside it.",
        bold_lead="On a phone"
    )
    pdf.styled_table(
        ["Section", "Pages", "Icon"],
        [
            ["overview", "home, my board", "Home, Grid"],
            ["activity", "tasks, personal, ideas, meetings", "CheckboxChecked, Sparkle, LightbulbFilament, PeopleTeam"],
            ["core", "accounts, contacts, projects", "Building, Person, Briefcase"],
            ["capture", "impacts", "Flash"],
            ["(Bottom)", "deactivated, about this site", "Archive, Info"],
        ],
        [20, 56, 99],
    )
    pdf.ln(3)
    pdf.body_text(
        "At the bottom of the sidebar you'll find your avatar, name, and a Sign out button."
    )
    pdf.body_text(
        "The top bar shows the name of the page you are on. On the right are the Search or "
        "create box and the sun/moon switch for the theme. Both are described later in this "
        "guide."
    )

    # ====================================================================
    # HOME
    # ====================================================================
    pdf.section_title("Home")

    pdf.body_text("Home (/) is the first page you see. It shows what to work on next.")
    pdf.body_text(
        "At the top are today's date and one sentence about your tasks, for example \"2 "
        'overdue, 3 due in the next 7 days." Below that are two tabs: Today and Insights.'
    )

    pdf.subsection_title("Today")
    pdf.body_text("Today lists the tasks that need attention, in up to four lists:")
    pdf.bullet("-- the date has passed and the task is not complete", bold_lead="Overdue")
    pdf.bullet("-- the date is today or in the six days after it", bold_lead="Next 7 days")
    pdf.bullet(
        "-- tasks set to Top priority that are not already in a list above",
        bold_lead="Top priority"
    )
    pdf.bullet(
        "-- tasks with the status Pending comm. or On hold that are not already in a list above",
        bold_lead="Waiting on others"
    )
    pdf.body_text(
        "A task shows once, in the first list it fits. Completed tasks are not shown. A "
        "list with nothing in it is left out. The number beside each heading is how many "
        "tasks are in that list."
    )
    pdf.body_text(
        "Use the Task type filter (All, Work, Personal, Learning) above the lists to show "
        "one type of task. Home remembers your choice."
    )
    pdf.body_text(
        "Each row shows the task name, its account, its date, its status, and its priority. "
        'Dates read as "Today", "Tomorrow", "Yesterday", or a weekday when they are close; '
        "otherwise you see the date. Dates in the Overdue list are red."
    )
    pdf.body_text("From a row you can:")
    pdf.bullet(
        "-- click the circle with a check mark at the start of the row (Mark complete). The "
        "task leaves the list.",
        bold_lead="Finish the task"
    )
    pdf.bullet("-- click its name. It opens in the side panel.", bold_lead="Open the task")
    pdf.bullet(
        "-- click the status or priority, then pick a new value from the menu.",
        bold_lead="Change the status or priority"
    )
    pdf.body_text(
        "If there is nothing to show, Home says so. \"You're clear\" means nothing is "
        "overdue, due in the next 7 days, top priority, or waiting on someone; the Open My "
        'board button takes you to the rest of your tasks. "Add your first task" appears '
        "when you have no tasks yet; the New task button opens the form. If the tasks can't "
        "be loaded, click Try again."
    )

    pdf.subsection_title("Insights")
    pdf.body_text(
        "Insights holds the figures and charts. They count all of your active tasks, of "
        "every type, whatever the Task type filter on Today is set to."
    )
    pdf.body_text("Four figures run across the top:")
    pdf.bullet("-- how many active tasks you have", bold_lead="Tasks")
    pdf.bullet(
        "-- the share of them that are complete, as a percentage and as a count",
        bold_lead="Complete"
    )
    pdf.bullet("-- how many have the status In progress", bold_lead="In progress")
    pdf.bullet(
        "-- how many are High or Top priority, including completed ones",
        bold_lead="High or top priority"
    )
    pdf.body_text("Four charts follow:")
    pdf.bullet(
        "-- a ring showing how many tasks are in each status, with the total in the middle "
        "and a list of the counts beside it",
        bold_lead="Status"
    )
    pdf.bullet("-- one bar for each priority: Low, Eh, High, Top priority", bold_lead="Priority")
    pdf.bullet("-- one bar each for Work, Personal, and Learning", bold_lead="Task type")
    pdf.bullet(
        "-- the eight accounts with the most tasks. Tasks with no account are counted "
        'together as "No account".',
        bold_lead="Tasks by account"
    )

    # ====================================================================
    # MY BOARD
    # ====================================================================
    pdf.section_title("My Board")

    pdf.body_text(
        "My Board (/board) shows your tasks as cards, in one column for each status. Use it "
        "to see where every task stands and to move tasks along."
    )
    pdf.body_text(
        "The board shows tasks only. Projects and ideas have their own pages in the sidebar."
    )

    pdf.subsection_title("Toolbar")
    pdf.bullet(
        "-- choose Work, Personal, Learning, or All. The board opens on Work and remembers "
        "your choice.",
        bold_lead="Task type"
    )
    pdf.bullet(
        "-- switch this on to look at tasks you have deactivated. See Deactivated Tasks below.",
        bold_lead="Show deactivated"
    )
    pdf.bullet("The toolbar also shows how many tasks are on the board.")

    pdf.subsection_title("Parking Lot")
    pdf.body_text(
        "The parking lot is a bar above the columns for records you want to keep in view. "
        "It holds up to 5 records, and they can be of any kind: a task, an idea, an "
        "account, a contact, a project, an impact, or a meeting. The heading shows how many "
        'are parked, for example "2 of 5".'
    )
    pdf.body_text("To park a record:")
    pdf.bullet("Open any record and click Park at the top of the side panel.")
    pdf.bullet("On a task card, click the ... button and choose Park.")
    pdf.bullet("Drag a task card onto the parking lot.")
    pdf.body_text(
        "Each parked record shows its name and what kind of record it is. Click the name to "
        "open the record. Click the X to take it out of the parking lot. Drag a parked "
        "record left or right to change the order."
    )
    pdf.body_text(
        "Click the Parking lot heading to close or open the bar. The board remembers which "
        "you chose. If the bar is closed and you drag a task card over it, it opens by "
        "itself."
    )
    pdf.body_text(
        "If you try to park a sixth record, a message tells you the parking lot is full. "
        "Remove one first."
    )
    pdf.body_text(
        "The parking lot is saved in this browser only. It does not follow you to another "
        "browser or computer."
    )

    pdf.subsection_title("Status Columns")
    pdf.body_text(
        "There are six columns, one for each status: Pondering, In progress, Pending comm., "
        "On hold, Wrapping up, and Complete. Each heading has a colored dot, the status "
        "name, and the number of tasks in the column. A task with no status sits in "
        "Pondering."
    )
    pdf.body_text(
        "In each column the most urgent tasks come first: Top priority, then High, Eh, and "
        "Low. Tasks with the same priority are in date order. You cannot drag cards into a "
        "different order within a column."
    )

    pdf.subsection_title("Task Cards")
    pdf.body_text(
        "Each card shows the task name, its date, its account, and its priority. A date "
        "that has passed is red, unless the task is complete."
    )
    pdf.bullet("Click the name to open the task in the side panel.")
    pdf.bullet("Click the priority to pick a different priority.")
    pdf.bullet(
        "Click the ... button for more: Move to another status, Park (or Remove from "
        "parking lot), and Deactivate."
    )

    pdf.subsection_title("Changing a Task's Status")
    pdf.body_text(
        "Drag the card to another column and drop it. The status is saved straight away. "
        "You can also click ... on the card and choose a status under Move to."
    )
    pdf.body_text(
        "If the change can't be saved, the card goes back to where it was and a message "
        "tells you."
    )

    pdf.subsection_title("Adding a Task")
    pdf.numbered_item(1, "Click Add task at the top of the column you want")
    pdf.numbered_item(2, "Type the task name and press Enter")
    pdf.numbered_item(
        3,
        "The box stays open, so you can type another. Press Esc when you are done. If you "
        "click somewhere else while a name is typed, that task is added and the box closes."
    )
    pdf.body_text(
        "The new task gets the status of that column, the task type you are filtering by "
        "(Work when the filter is All), and today's date. Open the task to add the rest."
    )

    pdf.subsection_title("Deactivated Tasks")
    pdf.body_text(
        "Switch on Show deactivated to see the tasks you have deactivated, in the same six "
        "columns. You cannot drag them, change them, or add tasks while the switch is on, "
        "but each card has a Restore button that brings the task back. Switch it off to go "
        "back to your active tasks."
    )

    # ====================================================================
    # WORKING WITH RECORDS
    # ====================================================================
    pdf.section_title("Working with Records")

    pdf.subsection_title("Creating a Record")
    pdf.body_text("There are three ways to create a record.")
    pdf.body_text("", bold_lead="From the record's page:")
    pdf.numbered_item(1, "Go to the page (for example, tasks)")
    pdf.numbered_item(
        2,
        "Click the New button at the top right (New Task, New Account, and so on)."
    )
    pdf.numbered_item(3, "Fill in the form and click Save")
    pdf.body_text(
        "press Ctrl+K, type the name of a task or an idea, and choose Create task or Create "
        "idea. See Search or Create below.",
        bold_lead="From anywhere, with the keyboard:"
    )
    pdf.body_text("click Add task at the top of a status column.", bold_lead="From My Board:")

    pdf.subsection_title("Opening a Record")
    pdf.body_text(
        "Click the name of any record. It opens in a side panel on the right, and the page "
        "you were on stays behind it. This works everywhere you see a record name: on the "
        "record pages, on Home, on My Board, in the parking lot, and in search results."
    )
    pdf.body_text(
        "To close the panel, click the X at its top right, press Esc, or click outside it."
    )

    pdf.subsection_title("Editing a Record")
    pdf.body_text(
        "There is no Edit button and no Save button. You change a field right where you see "
        "it, and it saves by itself."
    )
    pdf.bullet(
        "-- click the field, type, then press Enter or click somewhere else. In a large "
        "text box such as Description, Enter starts a new line, so click somewhere else (or "
        "press Tab) to save.",
        bold_lead="Text and dates"
    )
    pdf.bullet(
        "(status, priority, account, and so on) -- pick a value. It saves as soon as you pick.",
        bold_lead="Dropdowns"
    )
    pdf.bullet(
        "-- press Esc before you leave the field. The old value comes back.",
        bold_lead="To undo what you are typing"
    )
    pdf.bullet(
        "-- pick None in the dropdown.",
        bold_lead="To clear an account, contact, or project"
    )
    pdf.body_text(
        "The top of the panel says Saving... while a change is on its way and Saved when it "
        "is done. If a change can't be saved, the old value comes back and a message tells "
        "you which field failed. Nothing is lost without you knowing."
    )
    pdf.body_text(
        "Some fields can't be left empty: the name of any record, the date of a task or an "
        "impact, and the last name of a contact. If you empty one, the panel tells you and "
        "puts the old value back."
    )
    pdf.body_text(
        "When you open a record from inside another record (for example, a contact from an "
        "account), a Back button appears at the top left of the panel. It returns you to "
        "the record you came from."
    )

    pdf.subsection_title("Changing Status or Priority from a List")
    pdf.body_text(
        "You do not have to open a task to change its status or priority. On tasks, "
        "personal, Home, and My Board, click the status or the priority and pick a new "
        "value from the menu. On ideas you can change the priority the same way."
    )

    pdf.subsection_title("Deactivating a Record")
    pdf.body_text("Deactivating hides a record from the lists. It does not delete it.")
    pdf.bullet(
        "On a record page in list view, click the box icon at the end of the row (it shows "
        "Deactivate when you point at it)"
    )
    pdf.bullet("Or open the record and click Deactivate at the top of the side panel")
    pdf.bullet("On My Board, click ... on a task card and choose Deactivate")
    pdf.body_text(
        "A dialog asks you to confirm. If the record was in the parking lot, it is removed "
        "from there as well."
    )

    pdf.subsection_title("Bringing a Record Back")
    pdf.bullet(
        "-- the message that confirms the deactivation has an Undo link. It stays for eight "
        "seconds, and longer while your pointer is on it",
        bold_lead="Straight away"
    )
    pdf.bullet(
        "-- open deactivated at the bottom of the sidebar. Every deactivated record is "
        "listed there by kind. Click Restore on its row",
        bold_lead="Later"
    )
    pdf.bullet(
        "-- click the record's name on that page. It opens with a notice saying it is "
        "deactivated and can't be changed, and a Restore button",
        bold_lead="After a look"
    )
    pdf.body_text("A restored record goes back to its lists exactly as it was.")

    pdf.subsection_title("If a List Won't Load")
    pdf.body_text(
        "If My Work can't reach your data, the page says so (for example The tasks couldn't "
        "be loaded) and offers Try again. It does not show an empty list. If the rows were "
        "already on the page, they stay, with a note above them that they couldn't be "
        "refreshed."
    )

    # ====================================================================
    # SEARCH OR CREATE
    # ====================================================================
    pdf.section_title("Search or Create")

    pdf.body_text(
        "One box finds records, jumps to pages, and creates records. Open it by pressing "
        "Ctrl+K (Cmd+K on a Mac) on any page, or by clicking Search or create in the top "
        "bar."
    )
    pdf.bullet(
        "-- start typing a name. Matching accounts, contacts, tasks, ideas, projects, "
        "meetings, and impacts appear under Records, up to eight at a time. Choose one to "
        "open it in the side panel.",
        bold_lead="Find a record"
    )
    pdf.bullet(
        "-- type its name, then choose Create task, Create personal task, or Create idea. "
        "The record is created straight away and opens in the side panel so you can add "
        "details. A task made this way is dated today and starts in Pondering.",
        bold_lead="Create a task or an idea"
    )
    pdf.bullet(
        "-- under Create, choose New task, New personal task, New learning task, New idea, "
        "New meeting, New project, New account, New contact, or New impact.",
        bold_lead="Open a blank form"
    )
    pdf.bullet(
        "-- under Go to, choose a page. Typing part of its name narrows the list.",
        bold_lead="Go to a page"
    )
    pdf.body_text("Use the Up and Down arrow keys to move, Enter to choose, and Esc to close.")

    # ====================================================================
    # ENTITY PAGES
    # ====================================================================
    pdf.section_title("Entity Pages")

    pdf.body_text(
        "All 8 entity pages have a search box and a list/tile view toggle in the toolbar "
        "switching between a DataGrid (list) and 220px tile cards. Your preference is "
        "persisted to localStorage per page. In list view, click a column heading to sort."
    )

    pdf.subsection_title("Accounts")
    pdf.body_text(
        "Track customer accounts with optional parent account relationships. An account "
        "opens in a wider side panel. Below the name and parent account it lists everything "
        "linked to the account: contacts, tasks, ideas, impacts, and meetings, then its "
        "notes. Each list has an Add button that creates a new record already linked to the "
        "account. Click any record in a list to open it, then Back to return to the "
        "account."
    )

    pdf.subsection_title("Contacts")
    pdf.body_text(
        "Manage contact records linked to accounts. The side panel shows the contact's "
        "details plus related ideas."
    )

    pdf.subsection_title("Tasks (Action Items)")
    pdf.body_text(
        "Task management with status, priority, and type tracking. Supports "
        "work/personal/learning categorization. The side panel shows the task's details "
        "plus its notes."
    )
    pdf.body_text(
        "A Work/Personal/Learning/All dropdown (defaults to Work) filters action items by "
        "task type.",
        bold_lead="Filter:"
    )
    pdf.body_text(
        "Pondering -> In progress -> Pending comm. -> On hold -> Wrapping up -> Complete. "
        "The forms show the longer names used in Dataverse: Recognized/Pondering, In "
        "Progress, Pending Communication, On Hold, Wrapping Up, Complete.",
        bold_lead="Status workflow:"
    )
    pdf.body_text(
        "Low... but on deck for sure | Eh... Get to it when you can | High... next in line "
        "after top priority... | Top priority... no kidding! Lists and cards show the short "
        "names: Low, Eh, High, Top priority.",
        bold_lead="Priority options (dropdown order):"
    )
    pdf.body_text(
        "a date shows in red when it is before today and the task is not complete.",
        bold_lead="Overdue:"
    )

    pdf.subsection_title("Personal")
    pdf.body_text(
        "Dedicated page for personal action items (task type = Personal) that are not "
        "complete. It opens in tile view and has a search box for filtering by name. Click "
        "New Personal Task to add one; the type is set for you. When you set a task to "
        "Complete it leaves this page; you can still find it on tasks."
    )

    pdf.subsection_title("Ideas")
    pdf.body_text(
        "Idea pipeline with technology categorization (Copilot Studio, Canvas Apps, "
        "Model-Driven Apps, Power Automate, Power Pages, Azure, AI General, App General, "
        "Other), priority setting, and optional account, contact, and project association. "
        "The side panel shows the idea's details plus its notes."
    )

    pdf.subsection_title("Projects")
    pdf.body_text(
        "Project tracking linked to accounts. The side panel shows the project's details "
        "plus its notes."
    )

    pdf.subsection_title("Impacts")
    pdf.body_text(
        "Track business impacts with date and account association. A new impact saved "
        "without a date is dated today. The side panel shows the details; impacts have no "
        "notes."
    )

    pdf.subsection_title("Meeting Summaries")
    pdf.body_text(
        "Meeting documentation with extended text support (5000 char max) and optional "
        "account and project association. The Summary box shows how many characters you "
        "have used. Meetings have no notes."
    )

    # ====================================================================
    # NOTES & ATTACHMENTS
    # ====================================================================
    pdf.section_title("Notes & Attachments")

    pdf.body_text("Notes are available on accounts, action items, ideas, and projects.")
    pdf.numbered_item(
        1,
        "Open a record. Its notes are under the Notes heading at the bottom of the side panel."
    )
    pdf.numbered_item(2, "Type a note in the Add a note... box and click Add Note")
    pdf.numbered_item(3, "Click Attach to add a file (stored as base64 in Dataverse)")
    pdf.numbered_item(4, "Click the file name under a note to download the file")
    pdf.numbered_item(
        5,
        "Click the X on a note (Delete note) to permanently remove it. You are not asked to "
        "confirm, and it can't be undone."
    )
    pdf.body_text(
        "If the notes can't be loaded, the panel says so and offers Try again. It does not "
        'show "No notes yet" unless there really are none.'
    )
    pdf.body_text(
        "A deactivated record's notes can still be read, and their files downloaded. Notes "
        "can't be added or deleted until the record is restored."
    )

    # ====================================================================
    # THEME TOGGLE
    # ====================================================================
    pdf.section_title("Theme Toggle")

    pdf.body_text(
        "Use the sun/moon toggle in the top bar to switch between light and dark mode. Your "
        "preference is saved and persists across sessions. On first visit, the app respects "
        "your system preference."
    )

    # ====================================================================
    # COPILOT ASSISTANT
    # ====================================================================
    pdf.section_title("Copilot Assistant")

    pdf.body_text(
        "Click the rocket icon button (bottom-right corner) to open the AI chat panel. The "
        "first time you open it in a visit it takes a moment longer, while the chat loads. "
        "The assistant connects via SSO -- no additional sign-in needed. The first time "
        'you ever ask it something it replies "Let\'s get you connected first": click Open '
        "connection manager, wait for the page to show Microsoft Dataverse as connected, "
        "and come back. The answer arrives in the chat, or click Retry. You are not asked "
        "again. It answers as you: it can read and change only what you can. Close and "
        "reopen the panel to continue the same conversation. The chat adapts to your "
        "current theme, and on a phone it fits the screen."
    )
    pdf.body_text(
        "Click the reset button (circular arrow icon) in the chat header to end the current "
        "conversation and start a fresh one.",
        bold_lead="Reset conversation:"
    )
    pdf.body_text(
        "The rocket floats over the bottom-right corner of the page. Every page leaves "
        "empty space at the bottom, so you can always scroll the last row clear of it."
    )

    # ====================================================================
    # TIPS
    # ====================================================================
    pdf.section_title("Tips")

    pdf.bullet(
        "Use the sidebar to jump between pages. Collapsed mode shows icons with tooltips. "
        "Or press Ctrl+K and type the name of a page.",
        bold_lead="Quick navigation:"
    )
    pdf.bullet(
        "Ctrl+K (Cmd+K on a Mac) opens Search or create from any page.",
        bold_lead="Keyboard shortcut:"
    )
    pdf.bullet(
        "Press Tab when a page opens and choose Skip to content to go straight past the "
        "sidebar.",
        bold_lead="Keyboard only:"
    )
    pdf.bullet(
        "Click Undo on the message, or use the deactivated page later.",
        bold_lead="Undo a deactivation:"
    )
    pdf.bullet(
        "All entity pages support ?new=true in the URL to auto-open the create dialog.",
        bold_lead="New record links:"
    )
    pdf.bullet(
        "All entity pages support ?view=<id> in the URL to open a specific record in the "
        "side panel.",
        bold_lead="Deep links:"
    )
    pdf.bullet(
        "Park the records you keep coming back to (max 5). They stay at the top of My Board.",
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
