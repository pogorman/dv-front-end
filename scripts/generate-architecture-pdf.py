"""
Generate architecture.pdf from hardcoded content.
The content mirrors docs/ARCHITECTURE.md: when one changes, update the other.
Uses fpdf2 -- no external dependencies beyond what's already installed.

Usage: python scripts/generate-architecture-pdf.py
Output: docs/pdf/architecture.pdf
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
BRAND   = (74, 158, 255)     # #4a9eff
NAVY    = (10, 14, 24)       # dark cover bg
ACCENT  = (74, 158, 255)     # same as brand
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

# Entity accent colors
RED     = (248, 113, 113)    # #f87171 tasks
PURPLE  = (167, 139, 250)    # #a78bfa ideas
AMBER   = (245, 158, 11)     # #f59e0b impacts
CYAN    = (34, 211, 238)     # #22d3ee contacts
GREEN   = (61, 214, 140)     # #3dd68c summaries


class ArchitecturePDF(FPDF):
    def __init__(self):
        super().__init__(orientation="P", unit="mm", format="Letter")
        self.set_auto_page_break(auto=True, margin=25)

    def header(self):
        if self.page_no() == 1:
            return
        self.set_font("Helvetica", "I", 8)
        self.set_text_color(*LIGHT)
        self.cell(0, 6, sanitize_text("My Work -- Architecture"), align="L")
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
        self.set_draw_color(*DIVIDER)
        self.rect(self.l_margin, y_start, block_w, block_h, "FD")
        self.set_font("Courier", "", 7)
        self.set_text_color(*DARK)
        self.set_xy(self.l_margin + padding, y_start + padding)
        for line in lines:
            self.set_x(self.l_margin + padding)
            self.cell(block_w - padding * 2, line_h, line)
            self.ln(line_h)
        self.set_y(y_start + block_h + 3)

    def color_swatch(self, name, color, hex_code, x, y):
        """Draw a small color swatch with label."""
        self.set_fill_color(*color)
        self.rect(x, y, 6, 6, "F")
        self.set_xy(x + 8, y)
        self.set_font("Helvetica", "B", 8)
        self.set_text_color(*DARK)
        self.cell(25, 6, sanitize_text(name))
        self.set_font("Helvetica", "", 8)
        self.set_text_color(*MED)
        self.cell(20, 6, hex_code)


def build_pdf():
    pdf = ArchitecturePDF()
    pdf.set_margins(20, 20, 20)

    # ====================================================================
    # COVER PAGE
    # ====================================================================
    pdf.add_page()
    pdf.set_fill_color(*NAVY)
    pdf.rect(0, 0, pdf.w, 120, "F")

    pdf.set_y(35)
    pdf.set_font("Helvetica", "B", 36)
    pdf.set_text_color(*WHITE)
    pdf.cell(0, 16, "My Work", align="C", new_x="LMARGIN", new_y="NEXT")

    pdf.set_font("Helvetica", "", 16)
    pdf.set_text_color(*BRAND)
    pdf.cell(0, 10, "Architecture", align="C", new_x="LMARGIN", new_y="NEXT")

    pdf.set_y(80)
    pdf.set_draw_color(*BRAND)
    pdf.set_line_width(0.4)
    pdf.line(pdf.w * 0.3, pdf.get_y(), pdf.w * 0.7, pdf.get_y())
    pdf.set_line_width(0.2)

    pdf.set_y(90)
    pdf.set_font("Helvetica", "", 11)
    pdf.set_text_color(160, 185, 210)
    pdf.cell(0, 7, "System Design | December 2026", align="C", new_x="LMARGIN", new_y="NEXT")

    pdf.set_y(140)
    pdf.set_font("Helvetica", "", 10)
    pdf.set_text_color(*MED)
    pdf.multi_cell(0, 6.5, sanitize_text(
        "React 19 SPA with Fluent UI v9, MSAL authentication, "
        "Dataverse Web API backend, and embedded Copilot Studio agent. "
        "Hosted on Azure Static Web Apps at www.ohgeesolutions.com/work/."
    ), align="C")

    # ====================================================================
    # HIGH-LEVEL ARCHITECTURE
    # ====================================================================
    pdf.add_page()
    pdf.section_title("1. High-Level Architecture")

    pdf.body_text(
        "My Work is a React single-page application (SPA) served at "
        "https://www.ohgeesolutions.com/work/. It is built in this repo and deployed inside the "
        "og-portal Azure Static Web App (see section 7). It connects to Microsoft Dataverse via "
        "the Web API for all data operations and embeds a Copilot Studio agent for conversational "
        "AI assistance."
    )
    pdf.code_block(
        "+--------------------------------------------------------------+\n"
        "|                           Browser                            |\n"
        "|                                                              |\n"
        "|  +--------------------------------------------------------+  |\n"
        "|  |                   My Work React SPA                    |  |\n"
        "|  |                                                        |  |\n"
        "|  |  +-------------+  +-------------+  +----------------+  |  |\n"
        "|  |  |  AppShell   |  |    Pages    |  |  CopilotChat   |  |  |\n"
        "|  |  | (sidebar +  |  |   (CRUD)    |  | (Bot Framework |  |  |\n"
        "|  |  |  top bar)   |  |             |  |   Web Chat)    |  |  |\n"
        "|  |  +------+------+  +------+------+  +-------+--------+  |  |\n"
        "|  |         |                |                 |           |  |\n"
        "|  |         |         +------v------+  +-------v--------+  |  |\n"
        "|  |         |         |  dataverse  |  |  Direct Line   |  |  |\n"
        "|  |         |         | Service.ts  |  |  + SSO token   |  |  |\n"
        "|  |         |         +------+------+  +-------+--------+  |  |\n"
        "|  +---------+----------------+-----------------+-----------+  |\n"
        "|            |                |                 |              |\n"
        "+------------+----------------+-----------------+--------------+\n"
        "             |                |                 |\n"
        "      +------v------+  +------v------+  +-------v--------+\n"
        "      |  Azure AD   |  |  Dataverse  |  | Copilot Studio |\n"
        "      |   (MSAL)    |  |   Web API   |  |     Agent      |\n"
        "      |             |  |    v9.2     |  | (Bot Framework)|\n"
        "      +-------------+  +-------------+  +----------------+"
    )

    # ====================================================================
    # TECHNOLOGY STACK
    # ====================================================================
    pdf.section_title("2. Technology Stack")

    pdf.styled_table(
        ["Layer", "Technology", "Purpose"],
        [
            ["UI Framework", "React 19 + TypeScript", "Component-based SPA"],
            ["Component Library", "Fluent UI v9", "Microsoft design system"],
            ["Charts", "Recharts 2.15", "Animated horizontal bars with tooltips on Dashboard"],
            ["Animations", "Framer Motion 11.18", "Subtle entrance animations for dashboard cards and kanban tiles"],
            ["Authentication", "MSAL.js (@azure/msal-react)", "Azure AD OAuth 2.0 / OIDC"],
            ["Routing", "React Router v7 (HashRouter)", "Client-side navigation"],
            ["Backend Data", "Microsoft Dataverse Web API", "OData v4 REST API"],
            ["AI Assistant", "Copilot Studio + Bot Framework Web Chat", "Conversational agent"],
            ["Hosting", "Azure Static Web Apps (through og-portal)", "Global CDN, auto SSL"],
            ["Font", "Inter (Google Fonts)", "All UI text"],
            ["Styling", "Griffel (makeStyles) + glassmorphism CSS vars", "CSS-in-JS, component-scoped; --glass-* tokens switched via [data-theme] on <html>"],
        ],
        [25, 54, 91],
    )
    pdf.ln(3)

    # ====================================================================
    # AUTHENTICATION FLOW
    # ====================================================================
    pdf.section_title("3. Authentication Flow", keep=114)

    pdf.code_block(
        "+--------------+         +----------------+\n"
        "| User visits  |         | MSAL checks    |\n"
        "| My Work      +-------->| session cache  |\n"
        "+--------------+         +-------+--------+\n"
        "                                 |\n"
        "                    +------------+------------+\n"
        "                    |            |            |\n"
        "               HAS TOKEN     NO TOKEN    INTERACTION\n"
        "                    |            |        REQUIRED\n"
        "                    v            v            |\n"
        "          +----------------+ +----------+     |\n"
        "          | TokenProvider  | | Login    |     |\n"
        "          | Setup          | | Page     |<----+\n"
        '          | acquires token | | "Sign in |\n'
        '          | sets provider  | | with MS" |\n'
        "          +---------+------+ +----------+\n"
        "                    |\n"
        "                    v\n"
        "          +----------------+\n"
        "          | AppShell +     |\n"
        "          | Route Pages    |\n"
        "          | (full app)     |\n"
        "          +----------------+"
    )
    pdf.numbered_item(1, "App.tsx creates a PublicClientApplication instance from MSAL config")
    pdf.numbered_item(2, "MsalProvider wraps the entire component tree")
    pdf.numbered_item(3, "AuthenticatedTemplate / UnauthenticatedTemplate conditionally render:")
    pdf.bullet('-> Login page with "Sign in with Microsoft" button', bold_lead="Unauthenticated", indent=14)
    pdf.bullet("-> TokenProviderSetup -> AppShell with all routes", bold_lead="Authenticated", indent=14)
    pdf.numbered_item(
        4,
        "TokenProviderSetup waits for InteractionStatus.None, then calls setTokenProvider():"
    )
    pdf.bullet("Tries acquireTokenSilent first (cached/refreshed token)", indent=14)
    pdf.bullet("Falls back to acquireTokenPopup if interaction is required", indent=14)
    pdf.numbered_item(
        5,
        "Once the token provider is set, all child components can make authenticated Dataverse "
        "API calls"
    )

    pdf.subsection_title("Token Scopes", keep=35)
    pdf.styled_table(
        ["Scope", "Used For"],
        [
            ["https://og-dv.crm.dynamics.com/.default", "All Dataverse Web API calls"],
            ["api://3c6a1f01.../mcs-read-scope", "Copilot Studio SSO token exchange"],
        ],
        [87, 83],
    )
    pdf.ln(3)

    # ====================================================================
    # SECURITY ARCHITECTURE
    # ====================================================================
    pdf.section_title("4. Security Architecture")

    pdf.subsection_title("Authentication Controls")
    pdf.bullet("Azure AD single-tenant authentication required for all access")
    pdf.bullet("MSAL.js handles OAuth 2.0 authorization code flow with PKCE")
    pdf.bullet("Tokens stored in session storage (cleared on tab close)")
    pdf.bullet("Silent token refresh with popup fallback")

    pdf.subsection_title("Application Security")
    pdf.bullet("No backend server -- all API calls go directly to Dataverse with user's delegated token")
    pdf.bullet("Dataverse enforces row-level security based on the authenticated user")
    pdf.bullet("No secrets in source code (Direct Line secret is the sole .env variable)")
    pdf.bullet("Client-side routing uses HashRouter, so there are no server-side routes to protect")
    pdf.bullet("/work/* is anonymous at the portal; MSAL is the only sign-in for this app")

    pdf.subsection_title("Copilot Agent Security")
    pdf.bullet("Direct Line secret exchanged for short-lived conversation token immediately")
    pdf.bullet("SSO token scoped to bot's custom API -- cannot access Dataverse")
    pdf.bullet("User identity passed from MSAL account to bot context")
    pdf.bullet("File uploads disabled in Web Chat")

    # ====================================================================
    # DATA ARCHITECTURE
    # ====================================================================
    pdf.section_title("5. Data Architecture")

    pdf.subsection_title("Dataverse Environment")
    pdf.bullet("https://og-dv.crm.dynamics.com", bold_lead="Environment URL:")
    pdf.bullet("https://og-dv.crm.dynamics.com/api/data/v9.2", bold_lead="API Endpoint:")
    pdf.bullet("tdvsp_ (for custom tables)", bold_lead="Publisher Prefix:")

    pdf.subsection_title("Entity Relationship Diagram", keep=198)
    pdf.code_block(
        "                    +--------------+\n"
        "                    |   accounts   |<------------------------------+\n"
        "                    |              |                                |\n"
        "                    |  accountid   |<-- parentaccountid (self)     |\n"
        "                    |  name        |                                |\n"
        "                    +------+-------+                                |\n"
        "                           |                                        |\n"
        "          +----------------+----------------+------------------+   |\n"
        "          |                |                |                  |   |\n"
        "          v                v                v                  v   |\n"
        "   +-------------+  +-----------+  +--------------+  +------------+--+\n"
        "   |  contacts   |  |  impacts  |  | action items |  |   projects    |\n"
        "   |             |  |           |  |              |  |               |\n"
        "   | contactid   |  | impactid  |  | actionitemid |  |  projectid    |\n"
        "   | firstname   |  | name      |  | name         |  |  name         |\n"
        "   | lastname    |  | desc      |  | date         |  |  desc         |\n"
        "   | email       |  | date      |  | desc         |  |               |\n"
        "   | phone       |  |           |  | taskstatus   |  +-------+-------+\n"
        "   | jobtitle    |  +-----------+  | priority     |          |\n"
        "   +------+------+                 | tasktype     |          |\n"
        "          |                        +------+-------+          |\n"
        "          |                               |                  |\n"
        "          |    +----------------------+   |                  |\n"
        "          |    | meeting summaries    |   |                  |\n"
        "          |    |                      |   |                  |\n"
        "          |    | meetingsummaryid     |   |                  |\n"
        "          |    | name                 |   |                  |\n"
        "          |    | date                 |   |                  |\n"
        "          |    | summary              |   |                  |\n"
        "          |    +----------------------+   |                  |\n"
        "          |                               |                  |\n"
        "          v                               v                  v\n"
        "   +--------------+               +--------------+\n"
        "   |    ideas     |               | annotations  | (polymorphic)\n"
        "   |              |               |              |\n"
        "   | ideaid       |               |annotationid  |--> accounts\n"
        "   | name         |               |subject       |--> action items\n"
        "   | desc         |               |notetext      |--> ideas\n"
        "   | category     |               |filename      |--> projects\n"
        "   | priority     |               |documentbody  |\n"
        "   |              |               |isdocument    |\n"
        "   | <-- account  |               +--------------+\n"
        "   | <-- contact  |\n"
        "   | <-- project  |\n"
        "   +--------------+\n"
        "\n"
        "Notes: Ideas and Meeting Summaries both have a `tdvsp_Project` lookup to the projects table."
    )

    pdf.subsection_title("Table Reference", keep=83)
    pdf.styled_table(
        ["Entity", "Dataverse Table", "Primary Key", "Lookup to Account"],
        [
            ["Accounts", "accounts", "accountid", "parentaccountid (self)"],
            ["Contacts", "contacts", "contactid", "parentcustomerid"],
            ["Action Items", "tdvsp_actionitems", "tdvsp_actionitemid", "tdvsp_Customer"],
            ["Impacts", "tdvsp_impacts", "tdvsp_impactid", "tdvsp_Customer"],
            ["Ideas", "tdvsp_ideas", "tdvsp_ideaid", "tdvsp_Account + tdvsp_Contact + tdvsp_Project"],
            ["Projects", "tdvsp_projects", "tdvsp_projectid", "tdvsp_Account"],
            ["Meeting Summaries", "tdvsp_meetingsummaries", "tdvsp_meetingsummaryid", "tdvsp_Account + tdvsp_Project"],
            ["Notes / Attachments", "annotations", "annotationid", "objectid (polymorphic)"],
        ],
        [31, 37, 37, 65],
    )
    pdf.ln(3)

    pdf.subsection_title("OData API Patterns")
    pdf.body_text("", bold_lead="Reading data with expanded lookups:")
    pdf.code_block(
        "GET /accounts?$select=accountid,name\n"
        "  &$expand=parentaccountid($select=accountid,name)\n"
        "  &$orderby=name asc\n"
        "  &$top=100"
    )
    pdf.body_text("", bold_lead="Creating records with lookup binding:")
    pdf.code_block(
        "POST /tdvsp_actionitems\n"
        "{\n"
        '  "tdvsp_name": "Follow up on proposal",\n'
        '  "tdvsp_date": "2026-02-16",\n'
        '  "tdvsp_Customer@odata.bind": "/accounts(guid-here)"\n'
        "}"
    )
    pdf.body_text("", bold_lead="Deactivation (soft delete):")
    pdf.code_block(
        "PATCH /tdvsp_actionitems(guid)\n"
        "{\n"
        '  "statecode": 1\n'
        "}"
    )
    pdf.body_text("", bold_lead="Fetching inactive records (My Board A/I toggle):")
    pdf.code_block(
        "GET /tdvsp_actionitems?$filter=statecode eq 1&$select=...&$orderby=..."
    )
    pdf.body_text(
        "Service functions getActionItems, getIdeas, and getProjects accept an optional statecode "
        "parameter (0 for active, 1 for inactive; defaults to 0). Other pages calling these "
        "functions are unaffected due to the default."
    )

    # ====================================================================
    # APPLICATION COMPONENT ARCHITECTURE
    # ====================================================================
    pdf.section_title("6. Application Component Architecture", keep=72)

    pdf.subsection_title("Provider Hierarchy", keep=54)
    pdf.code_block(
        "MsalProvider                    <- Azure AD context\n"
        "  +- ThemeProvider              <- Dark/light mode context\n"
        "       +- FluentProvider        <- Fluent UI theme tokens\n"
        "            +- HashRouter       <- Client-side routing\n"
        "                 +- AuthenticatedTemplate\n"
        "                 |    +- TokenProviderSetup   <- Dataverse token gating\n"
        "                 |         +- Routes (AppShell + pages)\n"
        "                 +- UnauthenticatedTemplate\n"
        "                      +- LoginPage"
    )

    pdf.subsection_title("Key Components", keep=67)
    pdf.styled_table(
        ["Component", "File", "Purpose"],
        [
            ["AppShell", "components/AppShell.tsx", "Sidebar nav + top bar + main content area"],
            ["ConfirmDeactivateDialog", "components/ConfirmDeactivateDialog.tsx", '"Are you sure?" dialog for deactivating a record'],
            ["CopilotChat", "components/CopilotChat.tsx", "Floating AI chat widget (Copilot Studio)"],
            ["NotesTimeline", "components/NotesTimeline.tsx", "Reusable notes with attachments"],
            ["TileColorPicker", "components/TileColorPicker.tsx", "Priority/color dot overlay for tiles"],
            ["ThemeContext", "context/ThemeContext.tsx", "Dark/light mode state + localStorage persistence"],
            ["dataverseService", "services/dataverseService.ts", "Centralized API layer (37 exported functions)"],
        ],
        [38, 55, 77],
    )
    pdf.ln(3)

    pdf.subsection_title("API Service Layer")
    pdf.body_text("All Dataverse calls route through a single apiRequest helper in dataverseService.ts:")
    pdf.bullet("Acquires a fresh bearer token via the registered token provider on every call")
    pdf.bullet("Sets standard OData headers (OData-MaxVersion: 4.0, OData-Version: 4.0)")
    pdf.bullet("POST/PATCH requests include Prefer: return=representation")
    pdf.bullet("Returns parsed JSON for successful responses; null for 204")
    pdf.bullet("37 exported functions covering CRUD for all 7 entities + annotations + related records")

    # ====================================================================
    # DEPLOYMENT ARCHITECTURE
    # ====================================================================
    pdf.section_title("7. Deployment Architecture")

    pdf.body_text(
        "My Work has no deployment of its own. This repo holds the source. The private og-portal "
        "repo holds a copy of the compiled build in public/work/ and publishes it with the rest "
        "of the portal."
    )
    pdf.code_block(
        "dv-front-end                 og-portal                       Azure Static Web Apps\n"
        "npm run build  -- copy -->   public/work/  -- push main -->  www.ohgeesolutions.com/work/\n"
        "                                           (GitHub Actions)"
    )

    pdf.subsection_title("Hosting", keep=67)
    pdf.styled_table(
        ["Item", "Value"],
        [
            ["URL", "https://www.ohgeesolutions.com/work/"],
            ["Host", "The og-portal Azure Static Web App (resource details are in that repo's docs)"],
            ["Pipeline", "GitHub Actions in og-portal, on push to main"],
            ["Sign-in", "/work/* is anonymous at the portal, so users sign in once, through MSAL"],
            ["Bare domain", "ohgeesolutions.com redirects to the portal home page, not to My Work"],
            ["Previous host", "The dv-front-end Static Web App in rg-og-dv-spa-etc, parked for rollback. Do not deploy to it."],
        ],
        [38, 132],
    )
    pdf.ln(3)

    pdf.subsection_title("Settings the /work Path Depends On", keep=51)
    pdf.styled_table(
        ["Setting", "File", "What breaks without it"],
        [
            ['"homepage": "/work"', "package.json", "Scripts and styles are requested from the portal root and fail to load"],
            ["HashRouter", "src/App.tsx", "Refreshing or opening a link to an inner page returns a 404"],
            ["process.env.PUBLIC_URL in image paths", "src/components/CopilotChat.tsx", "Chat images are requested from the portal root and fail to load"],
            ['window.location.origin + "/work/" for both redirect URIs', "src/auth/msalConfig.ts", "Sign-in returns to the portal home page and loops"],
        ],
        [59, 41, 70],
    )
    pdf.ln(3)
    pdf.body_text(
        "The Entra app registration must list https://www.ohgeesolutions.com/work/ and "
        "http://localhost:3000/work/ as SPA redirect URIs."
    )

    pdf.subsection_title("Build and Deploy")
    pdf.body_text(
        "Run these in Git Bash from this repo, with og-portal checked out beside it on an "
        "up-to-date main. The Direct Line secret must be in .env before you build, because it is "
        "compiled into the bundle."
    )
    pdf.code_block(
        "# 1. Build\n"
        "npm run build                          # react-scripts -> ./build/\n"
        "\n"
        "# 2. Remove files the portal must not receive\n"
        "rm build/staticwebapp.config.json      # conflicts with the portal's own config\n"
        "rm -rf build/bartel                    # the portal gets this page from another repo\n"
        "\n"
        "# 3. Replace the portal's copy\n"
        "rm -rf ../og-portal/public/work\n"
        "cp -r build ../og-portal/public/work\n"
        "\n"
        "# 4. Check the redirect URIs: this should print 2 lines\n"
        "grep -oE 'window\\.location\\.origin\\+\"/work/\"' ../og-portal/public/work/static/js/main.*.js\n"
        "\n"
        "# 5. Publish\n"
        "cd ../og-portal\n"
        "git add public/work\n"
        'git commit -m "feat(work): update My Work build"\n'
        "git push origin main"
    )
    pdf.body_text("To undo a release, revert that commit in og-portal and push.")

    pdf.subsection_title("Environment Variables", keep=35)
    pdf.styled_table(
        ["Variable", "Purpose", "Set At"],
        [
            ["REACT_APP_COPILOT_DIRECT_LINE_SECRET", "Direct Line secret for Copilot chat", ".env file (build-time)"],
            ["PORT", "Dev server port (defaults to 3000)", ".env file (dev-time)"],
        ],
        [75, 55, 40],
    )
    pdf.ln(3)
    pdf.body_text(
        "Azure Static Web Apps handles HTTPS enforcement, global CDN, and automatic SSL. Routes "
        "and response headers come from og-portal's staticwebapp.config.json; the copy in this "
        "repo's public/ folder is not used in production."
    )

    # ====================================================================
    # COPILOT STUDIO INTEGRATION
    # ====================================================================
    pdf.section_title("8. Copilot Studio Integration", keep=106)

    pdf.subsection_title("Architecture", keep=88)
    pdf.code_block(
        "CopilotChat Component\n"
        "  1. User clicks rocket button\n"
        "  2. Acquire SSO token (MSAL)\n"
        "  3. Exchange DL secret -> conversation token\n"
        "  4. Create Direct Line connection\n"
        "  5. Create Web Chat store (SSO middleware)\n"
        "  6. Send startConversation event\n"
        "  7. Render Bot Framework Web Chat\n"
        "  8. Reset button tears down connection and starts fresh\n"
        "         |\n"
        "         v\n"
        "Bot Framework Direct Line\n"
        "  Token endpoint: directline.botframework.com\n"
        "         |\n"
        "         v\n"
        "Microsoft Copilot Studio Agent\n"
        "  SSO: signin/tokenExchange invoke activity\n"
        "  Greeting: startConversation event trigger"
    )

    pdf.subsection_title("SSO Token Exchange Flow")
    pdf.numbered_item(1, "App acquires Azure AD token for the bot's custom scope")
    pdf.numbered_item(2, "Bot sends signin/tokenExchange invoke activity")
    pdf.numbered_item(3, "Web Chat store middleware intercepts and posts token back")
    pdf.numbered_item(4, "Bot validates token and establishes authenticated context")
    pdf.numbered_item(5, "No manual sign-in card or popup shown to the user")

    # ====================================================================
    # DESIGN SYSTEM
    # ====================================================================
    pdf.section_title("9. Design System")

    pdf.subsection_title("Theme")
    pdf.bullet("ogBrand based on #4a9eff blue", bold_lead="Brand palette:")
    pdf.bullet("Inter everywhere (Google Fonts)", bold_lead="Font:")
    pdf.bullet("#0a0c10 bg, #12151c surface1, #1a1e28 surface2", bold_lead="Dark theme:")
    pdf.bullet("#252a36 -- subtle 1px borders preferred over shadows", bold_lead="Borders:")
    pdf.bullet("Cards: 8px borderRadius, 1px border, no boxShadow")

    pdf.subsection_title("Entity Accent Colors", keep=75)
    pdf.styled_table(
        ["Entity", "Color", "Hex"],
        [
            ["Tasks", "Red", "#f87171"],
            ["Ideas", "Purple", "#a78bfa"],
            ["Impacts", "Amber", "#f59e0b"],
            ["Accounts", "Blue", "#4a9eff"],
            ["Contacts", "Cyan", "#22d3ee"],
            ["Projects", "Blue", "#4a9eff"],
            ["Meetings", "Green", "#3dd68c"],
        ],
        [57, 54, 59],
    )
    pdf.ln(3)

    pdf.subsection_title("DataGrid List View Pattern")
    pdf.body_text("All 8 entity pages use a consistent pattern:")
    pdf.bullet("Fluent UI DataGrid inside a Card wrapper")
    pdf.bullet('Card: padding: "0px", overflow: "hidden", accent-colored 3px left border')
    pdf.bullet("Page header with filled icon + lowercase monospace title")
    pdf.bullet("Choice fields as colored badge pills")
    pdf.bullet("Clickable name links opening view dialogs")
    pdf.bullet("Edit/deactivate action buttons")
    pdf.bullet(
        "in each page's toolbar switching between DataGrid (list) and 220px tile cards. View "
        "preference persisted to localStorage per page.",
        bold_lead="List/tile view toggle"
    )

    pdf.subsection_title("Dashboard (Analytics)")
    pdf.body_text(
        "The home page (/) is an analytics/insights dashboard showing KPI cards and charts "
        "computed from action item data. It fetches all action items via getActionItems() and "
        "renders:"
    )
    pdf.bullet(
        "4 cards (Total Items, Completion Rate, In Progress, High/Top Priority) with "
        "accent-colored icon badges",
        bold_lead="KPI row:"
    )
    pdf.bullet("SVG donut chart with color-coded segments and legend", bold_lead="Status breakdown:")
    pdf.bullet("Horizontal bar chart by priority level", bold_lead="Priority distribution:")
    pdf.bullet(
        "Stacked bar + individual breakdown by type (Personal, Work, Learning)",
        bold_lead="Task types:"
    )
    pdf.bullet("Horizontal bar chart showing top 8 accounts", bold_lead="Items by account:")
    pdf.body_text(
        "Quick create buttons in the top bar navigate to entity pages with ?new=true. Card "
        "entrance animations use @keyframes dashCardIn with staggered delays, and the page has a "
        "subtle dot-grid background (dash-bg class)."
    )

    pdf.subsection_title("My Board Layout")
    pdf.body_text(
        "The board page (/board) uses a three-column layout filling viewport height, with a "
        "collapsible horizontal parking lot bar above the columns. Quick create buttons sit in a "
        "compact title bar row at the top and open inline dialogs. Columns left to right: Work "
        "(flex: 2) | Projects | Ideas. Each column has an accent-colored 3px left border, header "
        "(icon + title + count), and scrollable content area with vertical card list. The parking "
        "lot bar spans the full width above the columns, showing 200px-wide tiles flowing "
        "horizontally with scroll; it collapses/expands via a chevron (state persisted to "
        "localStorage)."
    )
    pdf.bullet(
        "includes a w/p/l/a toggle in the header to switch between work, personal, learning, and "
        "all action items.",
        bold_lead="Work column"
    )
    pdf.bullet(
        'Each column header has a small A/I pill. Clicking "I" fetches inactive (deactivated) '
        "records. Service functions getActionItems, getIdeas, and getProjects accept an optional "
        "statecode parameter (0|1, defaults to 0).",
        bold_lead="Active/inactive toggle:"
    )
    pdf.bullet(
        "have deactivate (trash) and park (car) action buttons on each tile, same pattern as work "
        "items.",
        bold_lead="Projects and Ideas columns"
    )
    pdf.bullet(
        "Items can be dragged from Work, Projects, or Ideas columns into the Parking Lot bar "
        "(auto-expands if collapsed). All column items can be reordered within their column via "
        "drag-and-drop. Custom ordering is persisted to localStorage.",
        bold_lead="Drag-and-drop:"
    )
    pdf.bullet(
        "Clicking action items, ideas, or projects opens inline view/edit dialogs on the board "
        "without navigating away."
    )

    pdf.subsection_title("My Board Tile Tooltips")
    pdf.body_text(
        "All board tiles use Fluent UI Tooltip with withArrow and showDelay={400} to reveal full "
        "record details on hover. Content varies by tile type (work tiles show "
        "description/status/priority; project tiles show description/account; parking lot tiles "
        'show entity type). Tooltip positioning is "above" for work tiles and "below" for '
        "projects and parking lot tiles."
    )

    pdf.subsection_title("Tile Color-Coding / Priority Dots")
    pdf.body_text(
        "Tiles across entity pages and the dashboard show colored dot pickers on hover (top-right "
        "corner). The system has two modes:"
    )
    pdf.styled_table(
        ["Mode", "Entities", "Storage", "Behavior"],
        [
            ["Priority-driven", "Tasks, Ideas, Personal, My Board (work + ideas)", "Dataverse tdvsp_priority", "Selecting a dot updates the priority field via API; tile bg tints from priority value"],
            ["Visual-only", "Projects, My Board (projects + parking lot)", "localStorage (og-tile-colors)", "Selecting a dot stores color locally; no Dataverse update"],
        ],
        [20, 47, 31, 72],
    )
    pdf.ln(3)
    pdf.body_text(
        "clear = no priority, blue = Low (#4a9eff), orange = Eh (#f59e0b), red = High (#f87171), "
        "dark red = Top Priority (#b91c1c).",
        bold_lead="Color mapping:"
    )
    pdf.body_text(
        "Key files: src/utils/tileColors.ts (color/priority mapping, localStorage persistence), "
        "src/components/TileColorPicker.tsx (dot picker UI), CSS rule in index.css "
        "(.tile-color-picker opacity on hover)."
    )

    # ====================================================================
    # OUTPUT
    # ====================================================================
    out_dir = os.path.join(os.path.dirname(__file__), "..", "docs", "pdf")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, "architecture.pdf")
    pdf.output(out_path)
    print(f"PDF generated: {os.path.abspath(out_path)}")


if __name__ == "__main__":
    build_pdf()
