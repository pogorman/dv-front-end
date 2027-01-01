"""
Generate faq.pdf from hardcoded content.
The content mirrors docs/FAQ.md: when one changes, update the other.
Uses fpdf2 -- no external dependencies beyond what's already installed.

Usage: python scripts/generate-faq-pdf.py
Output: docs/pdf/faq.pdf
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
Q_COLOR = (74, 158, 255)      # question color = brand blue


class FaqPDF(FPDF):
    def __init__(self):
        super().__init__(orientation="P", unit="mm", format="Letter")
        self.set_auto_page_break(auto=True, margin=25)

    def header(self):
        if self.page_no() == 1:
            return
        self.set_font("Helvetica", "I", 8)
        self.set_text_color(*LIGHT)
        self.cell(0, 6, sanitize_text("My Work -- Frequently Asked Questions"), align="L")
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

    def question(self, text, keep=22):
        if self.will_page_break(keep):
            self.add_page()
        self.ln(2)
        self.set_font("Helvetica", "B", 10.5)
        self.set_text_color(*Q_COLOR)
        self.multi_cell(0, 6, sanitize_text(text))
        self.ln(1)

    def answer(self, text):
        self.set_font("Helvetica", "", 9.5)
        self.set_text_color(*DARK)
        self.multi_cell(0, 5.5, sanitize_text(text))
        self.ln(3)

    def body_text(self, text):
        self.set_font("Helvetica", "", 9.5)
        self.set_text_color(*DARK)
        self.multi_cell(0, 5.5, sanitize_text(text))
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

    def code_block(self, text):
        text = sanitize_text(text)
        lines = text.split("\n")
        line_h = 3.8
        padding = 4
        block_w = self.w - self.l_margin - self.r_margin
        block_h = len(lines) * line_h + padding * 2
        if self.get_y() + block_h > self.h - 25:
            self.add_page()
        y_start = self.get_y()
        self.set_fill_color(*CODE_BG)
        self.set_draw_color(*CODE_BORDER)
        self.rect(self.l_margin, y_start, block_w, block_h, "FD")
        self.set_font("Courier", "", 7)
        self.set_text_color(*DARK)
        self.set_xy(self.l_margin + padding, y_start + padding)
        for line in lines:
            self.set_x(self.l_margin + padding)
            self.cell(block_w - padding * 2, line_h, line)
            self.ln(line_h)
        self.set_y(y_start + block_h + 3)

    def horizontal_rule(self):
        self.ln(1)
        self.set_draw_color(*DIVIDER)
        self.line(self.l_margin, self.get_y(), self.w - self.r_margin, self.get_y())
        self.ln(3)


def build_pdf():
    pdf = FaqPDF()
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
    pdf.cell(0, 10, "Frequently Asked Questions", align="C", new_x="LMARGIN", new_y="NEXT")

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
        "Common questions about My Work -- setup, authentication, data, home and my board, "
        "editing records, Copilot chat, theming, and development."
    ), align="C")

    # ====================================================================
    # GENERAL
    # ====================================================================
    pdf.add_page()
    pdf.section_title("General")

    pdf.question("What is My Work?")
    pdf.answer(
        "My Work is an internal business management tool built as a React SPA. It provides "
        "a unified interface for managing customer accounts, contacts, action items, "
        "projects, ideas, impacts, and meeting summaries -- all backed by Microsoft "
        "Dataverse."
    )

    pdf.question("Who is My Work for?")
    pdf.answer(
        "My Work is built for a Microsoft technical seller who needs to track customer "
        "relationships, action items, and ideas in a single place. It's also a reference "
        "architecture and sales demo for enterprise customers evaluating React + Dataverse "
        "+ Copilot Studio."
    )

    pdf.question("Where is My Work hosted?")
    pdf.answer(
        "At https://www.ohgeesolutions.com/work/. It is one part of the og-portal site, "
        "which runs on Azure Static Web Apps with global CDN distribution and automatic "
        "SSL. Going to ohgeesolutions.com on its own opens the portal home page, not My "
        "Work."
    )

    # ====================================================================
    # AUTHENTICATION
    # ====================================================================
    pdf.section_title("Authentication")

    pdf.question("How do I sign in?")
    pdf.answer(
        'Click "Sign in with Microsoft" on the login page. My Work uses Azure AD (MSAL) '
        "with your organizational account. No separate credentials needed."
    )

    pdf.question("Why do I have to sign in again after closing the tab?")
    pdf.answer(
        "Tokens are stored in session storage, which is cleared when the browser tab "
        "closes. This is a security choice -- open a new tab and sign in again."
    )

    pdf.question("Does My Work support multiple tenants?")
    pdf.answer(
        "No. My Work is configured for a single Azure AD tenant. Multi-tenant access would "
        "require configuration changes to the MSAL setup."
    )

    # ====================================================================
    # DATA
    # ====================================================================
    pdf.section_title("Data")

    pdf.question("Where is my data stored?")
    pdf.answer(
        "All data is stored in Microsoft Dataverse (formerly Common Data Service). The app "
        "connects to the Dataverse Web API at https://og-dv.crm.dynamics.com/api/data/v9.2."
    )

    pdf.question('What happens when I "delete" a record?')
    pdf.answer(
        "Records are deactivated (statecode set to 1), not permanently deleted. They're "
        "hidden from all lists and views but still exist in Dataverse. Notes/annotations "
        "are the exception -- those are actually deleted."
    )
    pdf.answer(
        "To deactivate a record, click the box icon at the end of its row in list view, or "
        "open the record and click Deactivate at the top of the side panel. On my board, "
        "click ... on a task card and choose Deactivate. A dialog asks you to confirm each "
        "time. The message that follows has an Undo link, for eight seconds."
    )

    pdf.question("Can I see or restore a deactivated record?")
    pdf.answer(
        "Yes. Open deactivated at the bottom of the sidebar. It lists every deactivated "
        "record, grouped by kind, each with a Restore button. Click a name to look at the "
        "record first: it opens read-only, with Restore at the top of the side panel."
    )
    pdf.answer(
        "There are two other ways back. Straight after deactivating, click Undo on the "
        "message. On my board, switch on Show deactivated and click Restore on a task card."
    )

    pdf.question("Is there a limit to how many records I can see?")
    pdf.answer(
        "No. Lists used to stop at 100 records. Now every record is read, 500 at a time, "
        "however many there are. That goes for the record pages, Home, my board, and the "
        "Search or create box, because they all read the same lists."
    )

    pdf.question("Why do pages open instantly the second time?")
    pdf.answer(
        "Each list is loaded once and kept while the app is open. When you come back to a "
        "page, the rows are shown at once, and if they are more than 30 seconds old they "
        "are refreshed quietly behind what you are looking at. Creating, changing, "
        "deactivating, or restoring a record refreshes the lists it appears in straight "
        "away."
    )

    pdf.question("What does \"couldn't be loaded\" mean?")
    pdf.answer(
        "The app could not reach Dataverse. It used to show an empty list when that "
        "happened, which looked as if your records were gone. Now it says The tasks "
        "couldn't be loaded and offers Try again. If rows were already on the page, they "
        "stay, under a note that they couldn't be refreshed."
    )

    pdf.question("Why did dates show one day early, and why were finished tasks marked overdue?")
    pdf.answer(
        "Both were bugs, and both are fixed. A task or impact date is stored as a day with "
        "no time, and Dataverse sends it as midnight UTC. The app used to convert that to "
        "local time, which in US time zones is the evening before, so every date showed one "
        "day early. Dates are now read as the calendar day they name. A task used to show "
        "red whenever its date had passed, even when it was complete. Now a date is overdue "
        "only when it is before today and the task is not complete."
    )

    pdf.question("How are file attachments stored?")
    pdf.answer(
        "Files are stored as base64-encoded data in Dataverse's annotations table. This "
        "means large files increase the record size in Dataverse. Keep attachments "
        "reasonable in size."
    )

    # ====================================================================
    # HOME & MY BOARD
    # ====================================================================
    pdf.section_title("Home & My Board")

    pdf.question("What is the difference between home and my board?")
    pdf.answer(
        "Home (/) opens on the tasks that need attention now: overdue, due in the next 7 "
        "days, top priority, and waiting on others. Its Insights tab has the figures and "
        "charts. My board (/board) shows every active task as a card, in one column for "
        "each status, with the Parking Lot bar above the columns. Both are accessible from "
        'the "overview" section of the sidebar.'
    )

    pdf.question("Where did the dashboard charts go?")
    pdf.answer(
        "They are on the Insights tab of Home. Click Insights next to Today. The four "
        "figures and the four charts (status, priority, task type, tasks by account) are "
        "all there. They count all of your active tasks, whatever the Task type filter on "
        "Today is set to."
    )

    pdf.question("Why does a task show in only one list on Home?")
    pdf.answer(
        "Each open task is listed once, in the first list it fits, in this order: Overdue, "
        "Next 7 days, Top priority, Waiting on others. So a top priority task that is "
        "overdue shows under Overdue, not under Top priority. A list with nothing in it is "
        "left out."
    )

    pdf.question("Why don't I see completed tasks on Home?")
    pdf.answer(
        "The Today tab lists open tasks only. Completed tasks are counted on the Insights "
        "tab. To see them, look in the Complete column on my board or on the tasks page."
    )

    pdf.question("What is the parking lot?")
    pdf.answer(
        "A short list of records you want to keep in view, shown in a bar at the top of my "
        "board. Park a record with the Park button at the top of its side panel, with Park "
        "in a task card's ... menu, or by dragging a task card onto the bar. Up to 5 "
        "records can be parked at a time, and they can be of any kind. Parked records are "
        "stored in your browser's localStorage -- they're per-browser, not per-user in "
        "Dataverse."
    )

    pdf.question("Where are projects and ideas on the board?")
    pdf.answer(
        "They are no longer on the board. My board now shows tasks only, in one column for "
        "each status, and status is something only tasks have. Projects and ideas each have "
        'their own page in the sidebar: projects under "core" and ideas under "activity". '
        "You can still keep one in view: open the project or idea and click Park, and it "
        "shows in the parking lot at the top of the board."
    )

    pdf.question("How do I change a task's status on my board?")
    pdf.answer(
        "Drag its card to another column and drop it. Or click ... on the card and choose a "
        "status under Move to. The change is saved straight away. If it can't be saved, the "
        "card goes back to its column and a message tells you."
    )

    pdf.question("How do I see full details for a task card?")
    pdf.answer(
        "Click the task name on the card. The task opens in the side panel with every field "
        "and its notes. Cards no longer show a tooltip when you hover over them."
    )

    pdf.question("What do the colors on status and priority mean?")
    pdf.answer(
        "Status and priority each show as a small pill: a colored dot and the name. Status "
        "colors: Pondering gray, In progress blue, Pending comm. amber, On hold purple, "
        "Wrapping up cyan, Complete green. Priority colors: Low gray, Eh blue, High amber, "
        "Top priority red. High and Top priority also get a tinted background so they stand "
        "out. A date in red is overdue: it is before today and the task is not complete. "
        "The name is always shown next to the color, so you never have to go by color "
        "alone."
    )

    pdf.question("Why is the priority dropdown ordered Low, Eh, High, Top Priority?")
    pdf.answer(
        "The dropdown is ordered by ascending severity so the most common choices (lower "
        "priority) appear first and the highest priority is a deliberate choice at the "
        "bottom. This order is the same in every form: the New dialogs, the side panel, and "
        "the Add dialogs on an account. The small menu that opens when you click a priority "
        "pill is the other way round, most urgent first, because there you are usually "
        "raising a priority."
    )

    pdf.question("Can I switch between list and tile views?")
    pdf.answer(
        "Yes. All 8 entity pages (Tasks, Personal, Ideas, Projects, Contacts, Impacts, "
        "Accounts, Meetings) have a list/tile view toggle in the toolbar. List view shows a "
        "DataGrid; tile view shows 220px cards. Your preference for each page is saved to "
        "localStorage and persists across sessions."
    )

    pdf.question("Can I reorder cards on my board?")
    pdf.answer(
        "No. Cards in a column are sorted for you: most urgent priority first, then "
        "earliest date. Dragging a card up or down within a column was removed, along with "
        "the order it used to save in your browser. To move a task up, raise its priority "
        "or bring its date forward. Records in the parking lot can still be dragged into a "
        "different order."
    )

    pdf.question("How do I drag items to the Parking Lot?")
    pdf.answer(
        "Drag a task card from any column and drop it onto the Parking Lot bar above the "
        "columns. This parks the task (same as choosing Park from the card's ... menu). If "
        "the bar is closed, it opens by itself when you drag a card over it. The max of 5 "
        "parked items still applies."
    )

    pdf.question("How do I see personal action items on my board?")
    pdf.answer(
        "Use Task type at the top of the board and choose Personal, or All to see every "
        "type. The board opens on Work and remembers your choice."
    )

    pdf.question("What happened to tile colours?")
    pdf.answer(
        "They were removed. The colored dots that appeared when you hovered over a tile are "
        "gone, and tiles are no longer tinted. The dots did two different things that "
        "looked the same: on tasks and ideas they changed the real priority in Dataverse, "
        "and on projects and parked items they only stored a color in your browser. "
        "Priority now has one place: the priority pill, which you click to change. Any "
        "priority you set on a task or an idea is still there, because it was saved in "
        "Dataverse. Colors you gave to projects or parked items are no longer shown."
    )

    pdf.question("Can projects have a priority?")
    pdf.answer(
        "No. Projects don't have a priority field in Dataverse. The old tile color on a "
        "project was stored in localStorage only (og-tile-colors) and was visual. The app "
        "no longer reads that key."
    )

    pdf.question("Can I set priority on ideas now?")
    pdf.answer(
        "Yes. Ideas now have a priority field (tdvsp_priority) in Dataverse, using the same "
        "values as task priority. You can set it by clicking the priority pill on the ideas "
        "page, or via the priority dropdown in the idea's side panel or the New Idea form."
    )

    pdf.question("How is my board sorted?")
    pdf.bullet(
        "In status order -- Pondering, In progress, Pending comm., On hold, Wrapping up, Complete",
        bold_lead="Columns:"
    )
    pdf.bullet(
        "By priority (Top priority first), then by date ascending (earliest first)",
        bold_lead="Cards in a column:"
    )
    pdf.bullet("In the order you arrange it", bold_lead="Parking lot:")

    # ====================================================================
    # OPENING & EDITING RECORDS
    # ====================================================================
    pdf.section_title("Opening & Editing Records")

    pdf.question("How do I open a record?")
    pdf.answer(
        "Click its name. The record opens in a side panel on the right, on top of the page "
        "you were on. It works the same from a list, a tile, Home, my board, the parking "
        "lot, and the Search or create box. Close the panel with the X, with Esc, or by "
        "clicking outside it."
    )

    pdf.question("Where did the Edit button go?")
    pdf.answer(
        "It was removed, together with the pencil icon in the lists. A record no longer has "
        "a separate view mode and edit mode. Open the record and change any field right "
        "where you see it. Fewer clicks, and you can't forget to leave edit mode."
    )

    pdf.question("Why is there no Save button?")
    pdf.answer(
        "Because every field saves by itself. A text or date field saves when you press "
        "Enter or click somewhere else. A dropdown saves when you pick a value. The top of "
        "the panel shows Saving... and then Saved. If a save fails, the field goes back to "
        "its old value and a message names the field, so what you see is always what is "
        "stored."
    )
    pdf.answer(
        "The forms that create a record are different. New Task, New Account, and the other "
        "New forms still have Save and Cancel, because nothing exists to save into until "
        "you confirm."
    )

    pdf.question("How do I undo a change in the side panel?")
    pdf.answer(
        "While you are still in the field, press Esc and the old value comes back. After "
        "the field has saved, change it back by hand. There is no undo history."
    )

    pdf.question("How do I create something quickly?")
    pdf.answer(
        "Press Ctrl+K (Cmd+K on a Mac) on any page, or click Search or create in the top "
        "bar. Type the name and choose Create task, Create personal task, or Create idea. "
        "The record is made at once and opens in the side panel so you can fill in the "
        "rest. A task made this way is dated today and starts in Pondering."
    )
    pdf.answer(
        "On my board, Add task at the top of a status column does the same for a task in "
        "that status: type a name and press Enter."
    )
    pdf.answer(
        "For any other kind of record, press Ctrl+K and choose New meeting, New project, "
        "New account, New contact, or New impact to open the blank form."
    )

    pdf.question("What else can the Search or create box do?")
    pdf.answer(
        "It finds records and pages. Type part of a name to see matching accounts, "
        "contacts, tasks, ideas, projects, meetings, and impacts, up to eight at a time; "
        "choose one to open it. Under Go to, choose a page to jump there. Move with the Up "
        "and Down arrow keys, choose with Enter, and close with Esc."
    )

    pdf.question("How do I change a status or priority without opening the record?")
    pdf.answer(
        "Click the status or priority pill and pick a new value from the menu. This works "
        "on tasks, personal, Home, and my board. On ideas it works for priority."
    )

    pdf.question("Why can't I clear the name or the date?")
    pdf.answer(
        "Some fields must have a value: the name of any record, the date of a task or an "
        "impact, and the last name of a contact. If you empty one, the panel says so and "
        "puts the old value back."
    )

    pdf.question("Can I link straight to a record?")
    pdf.answer(
        "Yes. Add ?view=<id> to the address of any entity page and that record opens in the "
        "side panel. Add ?new=true to open the page's New form."
    )

    pdf.question("Why did creating an idea or meeting with a project fail?")
    pdf.answer(
        "It was a bug, and it is fixed. The app sent the project link with the wrong "
        "capital letters (/tdvsp_Projects(...) where Dataverse expects "
        "/tdvsp_projects(...)), so Dataverse refused the whole record."
    )

    # ====================================================================
    # COPILOT CHAT
    # ====================================================================
    pdf.section_title("Copilot Chat")

    pdf.question("How do I open the AI chat?")
    pdf.answer(
        "Click the rocket icon button in the bottom-right corner of any page. The first "
        "time, the chat takes a moment longer to open: its code is only downloaded when you "
        "ask for it, which makes the rest of the app open faster."
    )

    pdf.question("If I close the chat, do I lose the conversation?")
    pdf.answer(
        "No. Closing the chat window hides it. Click the rocket again and the conversation "
        "is where you left it. It ends when you click the reset button, or reload or close "
        "the page."
    )

    pdf.question("The chat button is covering the last row. What do I do?")
    pdf.answer(
        "Scroll down. Every page now leaves empty space at the bottom, so the last row and "
        "its buttons scroll clear of the rocket."
    )

    pdf.question("Do I need to sign in separately for the chat?")
    pdf.answer(
        "No. The Copilot Studio agent requires a sign-in for every conversation, and the "
        "app answers it for you with the sign-in you already have (single sign-on), so you "
        "are not shown anything. If that ever fails you see a sign-in card in the chat with "
        "a Login button instead."
    )

    pdf.question("Can the chat access my Dataverse data?")
    pdf.answer(
        "Yes. The agent reads your tasks, ideas, projects, meetings, impacts, accounts and "
        "contacts from Dataverse, and can add or change them when you ask. It asks before "
        "it changes anything, and it deactivates a record instead of deleting it. It does "
        "this through its own Dataverse tool in Copilot Studio, as you: it can read and "
        "change only what you can already read and change in Dataverse."
    )

    pdf.question('The chat says "Let\'s get you connected first". What do I do?')
    pdf.answer(
        "That is the agent asking for your own Dataverse connection, once. Click Open "
        "connection manager. A Copilot Studio page opens and shows Microsoft Dataverse as "
        "connected, using the account you are signed in with. Go back to My Work: the "
        "answer arrives in the chat, or click Retry. You are not asked again."
    )

    pdf.question('The chat says "I\'m not sure how to help with that". Why?')
    pdf.answer(
        "It should not, for anything about your work. Until 31 December 2026 a setting in "
        'Copilot Studio ("Use general knowledge") was off, and the agent could not ask you '
        "a question back or answer a follow-up: it gave this reply instead. The setting is "
        "on now. Asked about something that is not your work, the agent says it only helps "
        "with My Work."
    )

    pdf.question("How does the chat know what day it is for me?")
    pdf.answer(
        "The app sends your own date with every message, and the agent uses it as "
        '"today". Without that it would use the UTC date, which on a US evening is already '
        "tomorrow: a task due today would be called overdue."
    )

    pdf.question("The chat said I have no tasks, but I do. Why?")
    pdf.answer(
        "That was a fault, fixed on 31 December 2026. Dataverse has a built-in table "
        "called Task, and My Work keeps its tasks in its own table. The agent had never "
        "been told which one to use, so it read the empty built-in one. Its instructions "
        "now name My Work's tables. They are in agent/instructions.md."
    )

    pdf.question("How do I reset the chat conversation?")
    pdf.answer(
        "Click the reset button (circular arrow icon) in the chat header, next to the close "
        "button. This ends the current conversation and starts a fresh one with a new "
        "greeting from the bot."
    )

    pdf.question("Is there a secret or key for the chat in the app?")
    pdf.answer(
        "No. The app used to carry a Direct Line secret in its JavaScript, where anyone "
        "could read it. It was removed in December 2026. The chat now asks the Copilot "
        "Studio agent's own token endpoint for a short-lived token for one conversation, "
        "and that needs no secret. What the agent will do for a caller is decided by the "
        "agent's own sign-in, set in Copilot Studio: since 31 December 2026 it requires "
        "sign-in for every conversation, and someone who has not signed in gets a sign-in "
        "card and nothing else."
    )

    pdf.question("What if the chat isn't responding?")
    pdf.answer(
        "The connection may have timed out. Click the reset button to start a new "
        "conversation. If the issue persists, the Copilot Studio agent may be experiencing "
        "issues."
    )

    # ====================================================================
    # THEME & DESIGN
    # ====================================================================
    pdf.section_title("Theme & Design")

    pdf.question("How do I switch between dark and light mode?")
    pdf.answer(
        "Use the sun/moon toggle in the top bar. Your preference is saved to localStorage "
        "and persists across sessions."
    )

    pdf.question("What font does My Work use?")
    pdf.answer(
        "Inter, loaded via Google Fonts. It's set as both the base font and monospace font "
        "in the Fluent UI theme tokens."
    )

    pdf.question("What's the design language?")
    pdf.answer(
        "Calm and plain. There is one accent color, the brand blue (#4a9eff), on neutral "
        "backgrounds. Cards have subtle 1px borders instead of shadows and 8px rounded "
        "corners. Sidebar labels and the page title in the top bar are lowercase; headings "
        "inside pages are sentence case in the same font as everything else."
    )
    pdf.answer(
        "Color is kept for things that carry meaning: status, priority, overdue dates, and "
        "the page you are on. There are no per-page colors, no colored left borders on "
        "lists, no glass (blurred, see-through) panels, and no entrance animations."
    )

    pdf.question("Why was the logo on the sign-in page hard to see?")
    pdf.answer("It was drawn in blue on a blue square. It is now white on the blue square.")

    # ====================================================================
    # DEVELOPMENT
    # ====================================================================
    pdf.section_title("Development", keep=52)

    pdf.question("How do I run My Work locally?", keep=34)
    pdf.code_block(
        "npm install\n"
        "npm start\n"
        "# App runs at http://localhost:3000/work/"
    )
    pdf.answer(
        "No .env file is needed. The port is fixed at 3000, because sign-in is only "
        "registered for that address; if something else is using the port, npm start stops "
        "and says so."
    )

    pdf.question("How do I run the tests?", keep=26)
    pdf.code_block(
        "npm test              # once\n"
        "npm run test:watch    # again on every change"
    )
    pdf.answer(
        "Tests use Vitest and Testing Library, and sit beside the code they test as "
        "*.test.ts or *.test.tsx."
    )

    pdf.question("How do I deploy?")
    pdf.answer(
        "Run npm run deploy:portal -- --push. It runs the tests, builds, checks that the "
        "build is fit to be served from /work, copies it into the sibling og-portal repo at "
        "public/work/, and commits and pushes that repo. GitHub Actions there publishes the "
        "site. Leave off -- --push to stop after the copy and look first. The steps are "
        "described in ARCHITECTURE.md."
    )
    pdf.answer(
        "Don't deploy to the old dv-front-end Static Web App. It is parked for rollback and "
        "no longer serves ohgeesolutions.com."
    )

    pdf.question("How do I add a new entity page?")
    pdf.numbered_item(1, "Define the TypeScript interface in src/types/index.ts")
    pdf.numbered_item(
        2,
        "Add CRUD functions in src/services/dataverseService.ts: a list read that takes "
        "statecode and uses listRequest, a read for one record by id, and activateXxx "
        "beside deactivateXxx"
    )
    pdf.numbered_item(
        3,
        "Add the record type to RecordType in src/context/RecordPanelContext.tsx, and "
        "describe it in src/data/records.ts. That gives it its shared lists and Restore. "
        "Then add its deactivated list to the lists object in src/pages/Deactivated.tsx, "
        "so it shows on the Deactivated page"
    )
    pdf.numbered_item(
        4,
        "Create the page component in src/pages/ (list, tiles, search, and the New dialog). "
        "Get the rows with useList(lists.<name>)"
    )
    pdf.numbered_item(
        5,
        "Create the side panel in src/panels/, using useRecord(type, id), and add it to the "
        "panels map in src/panels/RecordPanelHost.tsx"
    )
    pdf.numbered_item(6, "Add the route in App.tsx")
    pdf.numbered_item(7, "Add the nav item in AppShell.tsx")
    pdf.numbered_item(8, "Update the pageTitles record in AppShell.tsx")
    pdf.numbered_item(
        9,
        "Add the record type to src/components/CommandBar.tsx so it can be found and "
        "created with Ctrl+K"
    )

    pdf.question("Where are status and priority names and colors defined?")
    pdf.answer(
        "In one file, src/utils/taskMeta.ts. Every page, pill, board column, and chart "
        "reads from it. They used to be defined separately on each page and had drifted "
        'apart: one page said "Eh" where another said "Medium", and "Recognized" where '
        'another said "Pondering". Change a name or color there and it changes everywhere.'
    )

    pdf.question("What's the tdvsp_ prefix?")
    pdf.answer(
        "That's the Dataverse publisher prefix for custom tables in this environment. All "
        "custom entities use it (e.g., tdvsp_actionitems, tdvsp_ideas)."
    )

    # ====================================================================
    # KNOWN LIMITATIONS
    # ====================================================================
    pdf.section_title("Known Limitations")

    pdf.bullet(
        "-- requires an active internet connection for all operations",
        bold_lead="No offline support"
    )
    pdf.bullet(
        "-- cleared on tab close; re-auth required in new tabs",
        bold_lead="Session storage tokens"
    )
    pdf.bullet(
        "-- it starts a conversation for anyone who has its address, so the agent relies on "
        "its own sign-in, set in Copilot Studio, to protect what it can read and do",
        bold_lead="The chat's token endpoint is open"
    )
    pdf.bullet(
        "-- parking lot, view preferences, and the task type filters on Home and my board "
        "are per-browser, not synced across devices",
        bold_lead="localStorage features"
    )
    pdf.bullet(
        "-- a field in the side panel saves as soon as you leave it; Esc only undoes what "
        "you are still typing",
        bold_lead="No undo history"
    )
    pdf.bullet(
        "-- every record of a kind is loaded into the browser (500 at a time). That is "
        "quick for hundreds or a few thousand records; tens of thousands would need "
        "server-side search and paging",
        bold_lead="Very large lists are read in full"
    )
    pdf.bullet(
        "-- the pages fit a phone, but the six board columns and the wide list views scroll "
        "sideways there",
        bold_lead="Small screens"
    )
    pdf.bullet(
        "-- if a parked record is later deleted in Dataverse, its tile stays in the parking "
        "lot until you remove it with the X",
        bold_lead="Parked records are not checked"
    )

    # ====================================================================
    # OUTPUT
    # ====================================================================
    out_dir = os.path.join(os.path.dirname(__file__), "..", "docs", "pdf")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, "faq.pdf")
    pdf.output(out_path)
    print(f"PDF generated: {os.path.abspath(out_path)}")


if __name__ == "__main__":
    build_pdf()
