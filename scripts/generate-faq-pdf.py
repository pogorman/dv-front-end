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
        self.multi_cell(0, 6, sanitize_text("Q: " + text))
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
        "Common questions about My Work -- setup, authentication, data, "
        "dashboard features, Copilot chat, theming, and development."
    ), align="C")

    # ====================================================================
    # GENERAL
    # ====================================================================
    pdf.add_page()
    pdf.section_title("General")

    pdf.question("What is My Work?")
    pdf.answer(
        "My Work is an internal business management tool built as a React SPA. It provides a "
        "unified interface for managing customer accounts, contacts, action items, projects, "
        "ideas, impacts, and meeting summaries -- all backed by Microsoft Dataverse."
    )

    pdf.question("Who is My Work for?")
    pdf.answer(
        "My Work is built for a Microsoft technical seller who needs to track customer "
        "relationships, action items, and ideas in a single place. It's also a reference "
        "architecture and sales demo for enterprise customers evaluating React + Dataverse + "
        "Copilot Studio."
    )

    pdf.question("Where is My Work hosted?")
    pdf.answer(
        "At https://www.ohgeesolutions.com/work/. It is one part of the og-portal site, which "
        "runs on Azure Static Web Apps with global CDN distribution and automatic SSL. Going to "
        "ohgeesolutions.com on its own opens the portal home page, not My Work."
    )

    # ====================================================================
    # AUTHENTICATION
    # ====================================================================
    pdf.section_title("Authentication")

    pdf.question("How do I sign in?")
    pdf.answer(
        'Click "Sign in with Microsoft" on the login page. My Work uses Azure AD (MSAL) with your '
        "organizational account. No separate credentials needed."
    )

    pdf.question("Why do I have to sign in again after closing the tab?")
    pdf.answer(
        "Tokens are stored in session storage, which is cleared when the browser tab closes. This "
        "is a security choice -- open a new tab and sign in again."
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
        "Records are deactivated (statecode set to 1), not permanently deleted. They're hidden "
        "from all lists and views but still exist in Dataverse. Notes/annotations are the "
        "exception -- those are actually deleted."
    )

    pdf.question("Is there a limit to how many records I can see?")
    pdf.answer(
        "Queries are capped at 100 records ($top=100). Pagination is not currently implemented. "
        "If you have more than 100 records of a given type, only the first 100 will appear."
    )

    pdf.question("How are file attachments stored?")
    pdf.answer(
        "Files are stored as base64-encoded data in Dataverse's annotations table. This means "
        "large files increase the record size in Dataverse. Keep attachments reasonable in size."
    )

    # ====================================================================
    # DASHBOARD & MY BOARD
    # ====================================================================
    pdf.section_title("Dashboard & My Board")

    pdf.question("What is the difference between the dashboard and my board?")
    pdf.answer(
        "The dashboard (/) is an analytics page showing KPI cards, charts, and data "
        "visualizations computed from your action items. The my board (/board) is the "
        "kanban-style workspace with three columns (Work, Projects, Ideas) and a Parking Lot bar "
        "above them, where you manage and interact with individual records. Both are accessible "
        'from the "insights" section of the sidebar.'
    )

    pdf.question("What is the parking lot?")
    pdf.answer(
        'A bookmarking feature on my board. Click the car icon on any item to "park" it for quick '
        "access. Up to 5 items can be parked at a time. Parked items are stored in your browser's "
        "localStorage -- they're per-browser, not per-user in Dataverse."
    )

    pdf.question("How do I see full details for a board tile?")
    pdf.answer(
        "Hover over any tile (work, projects, or parking lot) on my board for about half a "
        "second. A tooltip with an arrow appears showing the full details that get truncated on "
        "the small tile -- name, description, date, account, status, priority (for work tiles) or "
        "description and account (for project tiles). You can also click the tile to open the "
        "full view/edit dialog."
    )

    pdf.question("What do the colored badges on work tiles mean?")
    pdf.answer(
        'Work tiles show up to two types of colored pill badges. At bottom-left: "Top Priority" '
        '(red) if the item is marked top priority, or "Overdue" (amber) if the date has passed. '
        "At bottom-right: the current workflow status (Pondering, In Progress, Pending Comm., On "
        "Hold, or Wrapping Up) in a matching color."
    )

    pdf.question("Why is the priority dropdown ordered Low, Eh, High, Top Priority?")
    pdf.answer(
        "The dropdown is ordered by ascending severity so the most common choices (lower "
        "priority) appear first and the highest priority is a deliberate choice at the bottom. "
        "This order is consistent across all pages (Tasks, My Board, Accounts, Personal)."
    )

    pdf.question("Can I switch between list and tile views?")
    pdf.answer(
        "Yes. All 8 entity pages (Tasks, Personal, Ideas, Projects, Contacts, Impacts, Accounts, "
        "Meetings) have a list/tile view toggle in the toolbar. List view shows a DataGrid; tile "
        "view shows 220px cards. Your preference for each page is saved to localStorage and "
        "persists across sessions."
    )

    pdf.question("How do I reorder items on my board?")
    pdf.answer(
        "Drag and drop. Grab any item within a column and drag it up or down to reorder. Your "
        "custom order is saved to localStorage and persists across sessions."
    )

    pdf.question("How do I drag items to the Parking Lot?")
    pdf.answer(
        "Drag an item from the Work, Projects, or Ideas column and drop it onto the Parking Lot "
        "bar above the columns. This parks the item for quick access (same as clicking the car "
        "icon). The max of 5 parked items still applies."
    )

    pdf.question("How do I see personal action items on my board?")
    pdf.answer(
        "Click the w/p/l/a toggle in the Work column header to switch between work (w), personal "
        "(p), learning (l), and all (a) action items. The toggle is a small button group next to "
        "the column title."
    )

    pdf.question("What are the colored dots on tiles?")
    pdf.answer(
        "When you hover over a tile (on my board or on entity page tile views), small colored "
        "dots appear in the top-right corner. These let you set a priority/color for the tile. "
        "For action items and ideas, selecting a dot updates the Dataverse priority field. For "
        "projects and parking lot items, the color is visual-only and stored in your browser's "
        "localStorage. Colors: blue = Low, orange = Eh, red = High, dark red = Top Priority. "
        "Click the empty circle to clear."
    )

    pdf.question("Do priority dots on projects save to Dataverse?")
    pdf.answer(
        "No. Projects don't have a priority field in Dataverse. The color is stored in "
        "localStorage only (og-tile-colors) and is visual -- it's per-browser, not synced across "
        "devices."
    )

    pdf.question("Can I set priority on ideas now?")
    pdf.answer(
        "Yes. Ideas now have a priority field (tdvsp_priority) in Dataverse, using the same "
        "values as task priority. You can set it via the priority dots on tiles, or via the "
        "priority dropdown in the idea's new/edit form."
    )

    pdf.question("How is my board sorted?")
    pdf.bullet(
        "By date ascending (past/overdue first, then nearest upcoming)",
        bold_lead="Action items (work column):"
    )
    pdf.bullet("By name", bold_lead="Projects column:")
    pdf.bullet("By created date descending (newest first)", bold_lead="Ideas column:")

    # ====================================================================
    # COPILOT CHAT
    # ====================================================================
    pdf.section_title("Copilot Chat")

    pdf.question("How do I open the AI chat?")
    pdf.answer("Click the rocket icon button in the bottom-right corner of any page.")

    pdf.question("Do I need to sign in separately for the chat?")
    pdf.answer(
        "No. The chat uses SSO (Single Sign-On) -- it automatically exchanges your Azure AD token "
        "with the Copilot Studio agent. No additional sign-in is needed."
    )

    pdf.question("Can the chat access my Dataverse data?")
    pdf.answer(
        "The SSO token given to the bot is scoped to the bot's custom API only. It cannot "
        "directly access Dataverse data. The bot has its own knowledge sources and capabilities "
        "configured in Copilot Studio."
    )

    pdf.question("How do I reset the chat conversation?")
    pdf.answer(
        "Click the reset button (circular arrow icon) in the chat header, next to the close "
        "button. This tears down the current Direct Line connection and starts a fresh "
        "conversation with a new greeting from the bot."
    )

    pdf.question("What if the chat isn't responding?")
    pdf.answer(
        "The Direct Line connection may have timed out. Close the chat panel and reopen it, or "
        "click the reset button to establish a new connection. If the issue persists, the Copilot "
        "Studio agent may be experiencing issues."
    )

    # ====================================================================
    # THEME & DESIGN
    # ====================================================================
    pdf.section_title("Theme & Design")

    pdf.question("How do I switch between dark and light mode?")
    pdf.answer(
        "Use the sun/moon toggle in the top bar. Your preference is saved to localStorage and "
        "persists across sessions."
    )

    pdf.question("What font does My Work use?")
    pdf.answer(
        "Inter, loaded via Google Fonts. It's set as both the base font and monospace font in the "
        "Fluent UI theme tokens."
    )

    pdf.question("What's the design language?")
    pdf.answer(
        "Subtle 1px borders over shadows, 8px border-radius cards, lowercase monospace section "
        "headers with letter-spacing. Entity pages use accent-colored 3px left borders on "
        "DataGrid cards. The brand palette is based on #4a9eff blue."
    )

    # ====================================================================
    # DEVELOPMENT
    # ====================================================================
    pdf.section_title("Development", keep=53)

    pdf.question("How do I run My Work locally?", keep=35)
    pdf.code_block(
        "npm install\n"
        'echo "REACT_APP_COPILOT_DIRECT_LINE_SECRET=your-secret" > .env\n'
        "npm start\n"
        "# App runs at http://localhost:3000/work/"
    )

    pdf.question("How do I deploy?")
    pdf.answer(
        "Build this repo, copy the build into the sibling og-portal repo at public/work/, and "
        "push og-portal to main. GitHub Actions there publishes the site. The exact commands are "
        "in ARCHITECTURE.md."
    )
    pdf.answer(
        "Don't deploy to the old dv-front-end Static Web App. It is parked for rollback and no "
        "longer serves ohgeesolutions.com."
    )

    pdf.question("How do I add a new entity page?")
    pdf.numbered_item(1, "Define the TypeScript interface in src/types/index.ts")
    pdf.numbered_item(2, "Add CRUD functions in src/services/dataverseService.ts")
    pdf.numbered_item(3, "Create the page component in src/pages/")
    pdf.numbered_item(4, "Add the route in App.tsx")
    pdf.numbered_item(5, "Add the nav item in AppShell.tsx")
    pdf.numbered_item(6, "Update the pageTitles record in AppShell.tsx")

    pdf.question("What's the tdvsp_ prefix?")
    pdf.answer(
        "That's the Dataverse publisher prefix for custom tables in this environment. All custom "
        "entities use it (e.g., tdvsp_actionitems, tdvsp_ideas)."
    )

    # ====================================================================
    # KNOWN LIMITATIONS
    # ====================================================================
    pdf.section_title("Known Limitations")

    pdf.bullet("-- requires an active internet connection for all operations", bold_lead="No offline support")
    pdf.bullet("-- no pagination for large datasets", bold_lead="100-record cap")
    pdf.bullet("-- cleared on tab close; re-auth required in new tabs", bold_lead="Session storage tokens")
    pdf.bullet(
        "-- compiled into JavaScript at build time; exchanged for a conversation token before use",
        bold_lead="Direct Line secret in bundle"
    )
    pdf.bullet(
        "-- parking lot, view preferences, column ordering, and pinned notes are per-browser, not "
        "synced across devices",
        bold_lead="localStorage features"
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
