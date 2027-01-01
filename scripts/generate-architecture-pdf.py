"""
Generate architecture.pdf from hardcoded content.
The content mirrors docs/ARCHITECTURE.md: when one changes, update the other.
Uses fpdf2 -- no external dependencies beyond what's already installed.

Usage: python scripts/generate-architecture-pdf.py
Output: docs/pdf/architecture.pdf
"""

from fpdf import FPDF
import os
import re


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

# Other palette colors
RED     = (248, 113, 113)    # #f87171
PURPLE  = (167, 139, 250)    # #a78bfa
AMBER   = (245, 158, 11)     # #f59e0b
CYAN    = (34, 211, 238)     # #22d3ee
GREEN   = (61, 214, 140)     # #3dd68c


# A "v" that stands alone in a diagram (not part of a word such as "v9.2") is a down arrow
ARROW_DOWN = re.compile(r"(?<![A-Za-z0-9.])v(?![A-Za-z0-9.])")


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

    def code_block(self, text, arrows=False):
        """Draw a block of fixed-width text.

        With arrows=True, a lone "v" in a diagram is drawn as a small down arrow and not
        printed as a letter, so the PDF text has the same words as the markdown.
        """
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
        char_w = self.get_string_width("M")
        self.set_fill_color(*DARK)
        for line in lines:
            if arrows:
                for match in ARROW_DOWN.finditer(line):
                    cx = self.l_margin + padding + self.c_margin + (match.start() + 0.5) * char_w
                    top = self.get_y() + 1.0
                    self.polygon([(cx - 0.65, top), (cx + 0.65, top), (cx, top + 1.5)], style="F")
                line = ARROW_DOWN.sub(" ", line)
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
        "|  |         |         | shared lists|  |  Direct Line   |  |  |\n"
        "|  |         |         | + dataverse |  |  + SSO token   |  |  |\n"
        "|  |         |         | Service.ts  |  |  (on demand)   |  |  |\n"
        "|  |         |         +------+------+  +-------+--------+  |  |\n"
        "|  +---------+----------------+-----------------+-----------+  |\n"
        "|            |                |                 |              |\n"
        "+------------+----------------+-----------------+--------------+\n"
        "             |                |                 |\n"
        "      +------v------+  +------v------+  +-------v--------+\n"
        "      |  Azure AD   |  |  Dataverse  |  | Copilot Studio |\n"
        "      |   (MSAL)    |  |   Web API   |  |     Agent      |\n"
        "      |             |  |    v9.2     |  | (Bot Framework)|\n"
        "      +-------------+  +-------------+  +----------------+",
        arrows=True
    )

    # ====================================================================
    # TECHNOLOGY STACK
    # ====================================================================
    pdf.section_title("2. Technology Stack", keep=104)

    pdf.styled_table(
        ["Layer", "Technology", "Purpose"],
        [
            ["UI Framework", "React 19 + TypeScript", "Component-based SPA"],
            ["Build Tool", "Vite 8", "Dev server, production build, on-demand loading of the chat"],
            ["Tests", "Vitest + Testing Library (jsdom)", "Unit and component tests, run with npm test"],
            ["Component Library", "Fluent UI v9", "Microsoft design system"],
            ["Charts", "Recharts 2.15", "Horizontal bar charts on the Insights tab of Home"],
            ["Authentication", "MSAL.js (@azure/msal-react)", "Azure AD OAuth 2.0 / OIDC"],
            ["Routing", "React Router v7 (HashRouter)", "Client-side navigation"],
            ["Backend Data", "Microsoft Dataverse Web API", "OData v4 REST API"],
            ["AI Assistant", "Copilot Studio + Bot Framework Web Chat", "Conversational agent"],
            ["Hosting", "Azure Static Web Apps (through og-portal)", "Global CDN, auto SSL"],
            ["Font", "Inter (Google Fonts)", "All UI text"],
            ["Styling", "Griffel (makeStyles)", "CSS-in-JS, component-scoped; colors come from the Fluent theme tokens, so dark and light mode need no CSS of their own"],
        ],
        [27, 55, 93],
    )
    pdf.ln(3)
    pdf.body_text(
        "There is no animation library. Framer Motion was removed in the December 2026 "
        "redesign, together with the glass (blurred, see-through) card styles and their "
        "--glass-* CSS variables."
    )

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
        "          +----------------+",
        arrows=True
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
    pdf.bullet("No secrets in the source code or in the build. The app needs no .env file")
    pdf.bullet(
        "The Dataverse sign-in token is only ever sent to the Dataverse base URL. The service "
        'layer refuses any other address, including a "next page" link that points elsewhere'
    )
    pdf.bullet("Client-side routing uses HashRouter, so there are no server-side routes to protect")
    pdf.bullet("/work/* is anonymous at the portal; MSAL is the only sign-in for this app")

    pdf.subsection_title("Copilot Agent Security")
    pdf.bullet(
        "No Direct Line secret. The chat asks the agent's token endpoint in Copilot Studio for "
        "a short-lived conversation token, and that endpoint needs no secret"
    )
    pdf.bullet(
        "The token endpoint will start a conversation for anyone who has its address. What "
        "protects the agent is its own sign-in (Entra ID, set in Copilot Studio to "
        '"Require users to sign in"): the first thing every conversation gets is a sign-in '
        "card, and nothing the agent can read or do is reachable before it is answered. "
        "Only accounts in the app's own tenant can sign in"
    )
    pdf.bullet(
        "The agent's Dataverse tool uses the signed-in user's credentials, not its maker's. "
        "Through the agent a person can read and change only what they can already read "
        "and change in Dataverse. The first time, each user connects once: the agent "
        "replies with a link to its connection page, and answers when the connection shows "
        "as connected"
    )
    pdf.bullet(
        "Both settings were turned on and checked on 31 December 2026. Before that, "
        'sign-in was "as needed" and the tool ran on the maker\'s connection, so a script '
        "with no sign-in could read, create and deactivate tasks through the agent. The "
        "same script now gets the sign-in card and no data"
    )
    pdf.bullet(
        'If Web channel security ("Require secured access") is turned on in Copilot Studio, '
        "the token endpoint stops working. The chat would then need a server-side token "
        "exchange, which this app does not have"
    )
    pdf.bullet(
        "The deploy checks stop a build that contains a Direct Line secret exchange from "
        "reaching the portal"
    )
    pdf.bullet(
        "SSO token scoped to bot's custom API -- cannot access Dataverse. It tells the agent "
        "who the user is; the agent then reaches Dataverse through its own tool and that "
        "user's connection (section 8), not with this token"
    )
    pdf.bullet("User identity passed from MSAL account to bot context")
    pdf.bullet("File uploads disabled in Web Chat")

    # ====================================================================
    # DATA ARCHITECTURE
    # ====================================================================
    pdf.section_title("5. Data Architecture", keep=48)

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
        "Notes: Ideas and Meeting Summaries both have a `tdvsp_Project` lookup to the projects table.",
        arrows=True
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

    pdf.subsection_title("OData API Patterns", keep=46)
    pdf.body_text("", bold_lead="Reading data with expanded lookups:")
    pdf.code_block(
        "GET /accounts?$filter=statecode eq 0\n"
        "  &$select=accountid,name\n"
        "  &$expand=parentaccountid($select=accountid,name)\n"
        "  &$orderby=name asc\n"
        "Prefer: odata.maxpagesize=500"
    )
    pdf.body_text(
        "There is no $top. Dataverse answers with up to 500 rows and, when there are more, an "
        "@odata.nextLink address for the next page. listRequest follows it until there are no "
        "more pages (at most 40 pages, 20,000 rows, as a stop against a runaway loop), so a "
        "list always holds every record."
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
    pdf.body_text("", bold_lead="Restoring a deactivated record:")
    pdf.code_block(
        "PATCH /tdvsp_actionitems(guid)\n"
        "{\n"
        '  "statecode": 0\n'
        "}"
    )
    pdf.body_text("Each record type has an activateXxx function beside its deactivateXxx.")
    pdf.body_text(
        "",
        bold_lead='Fetching inactive records (the Deactivated page, and the "Show deactivated" '
                  "switch on My Board):"
    )
    pdf.code_block(
        "GET /tdvsp_actionitems?$filter=statecode eq 1&$select=...&$orderby=..."
    )
    pdf.body_text(
        "All seven list functions accept an optional statecode parameter (0 for active, 1 for "
        "inactive; defaults to 0)."
    )
    pdf.body_text("", bold_lead="Reading one record (the side panel):")
    pdf.code_block(
        "GET /tdvsp_actionitems(guid)?$select=...,statecode&$expand=tdvsp_Customer($select=accountid,name)"
    )
    pdf.body_text(
        "The single-record reads select the same columns as the lists, plus statecode, so "
        "the panel can tell that a record is deactivated and show it read-only."
    )
    pdf.body_text("", bold_lead="Saving one field (the side panel):")
    pdf.code_block(
        "PATCH /tdvsp_actionitems(guid)\n"
        "{\n"
        '  "tdvsp_priority": 468510003\n'
        "}"
    )
    pdf.body_text("Each field in the side panel sends only its own value.")
    pdf.body_text("", bold_lead="Clearing a lookup:")
    pdf.code_block(
        "PATCH /tdvsp_ideas(guid)\n"
        "{\n"
        '  "tdvsp_Project@odata.bind": null\n'
        "}"
    )
    pdf.body_text(
        "The table name in a bind path is all lowercase: /tdvsp_projects(guid). Dataverse "
        "rejects /tdvsp_Projects(guid)."
    )

    pdf.subsection_title("Date-Only Columns")
    pdf.body_text(
        "The date on an action item and on an impact is a date-only column. Dataverse "
        "returns it as midnight UTC, for example 2026-04-20T00:00:00Z. Passed to new "
        "Date(), that value becomes the evening of April 19 in US time zones. parseDate() "
        "in src/utils/formatDate.ts reads such a value as the calendar day it names, and "
        "every page uses it (directly or through formatDate()). isOverdue(date, status) in "
        "the same file is the one definition of overdue: the date is before today and the "
        "status is not Complete. When the app writes today's date it sends the local day as "
        "YYYY-MM-DD."
    )

    # ====================================================================
    # APPLICATION COMPONENT ARCHITECTURE
    # ====================================================================
    pdf.section_title("6. Application Component Architecture", keep=78)

    pdf.subsection_title("Provider Hierarchy", keep=60)
    pdf.code_block(
        "MsalProvider                    <- Azure AD context\n"
        "  +- ThemeProvider              <- Dark/light mode context\n"
        "       +- FluentProvider        <- Fluent UI theme tokens\n"
        "            +- HashRouter       <- Client-side routing\n"
        "                 +- AuthenticatedTemplate\n"
        "                 |    +- TokenProviderSetup   <- Dataverse token gating\n"
        "                 |         +- Routes (AppShell + pages)\n"
        "                 |              +- NotificationProvider       <- Toasts\n"
        "                 |                   +- RecordPanelProvider   <- Which record is open\n"
        "                 +- UnauthenticatedTemplate\n"
        "                      +- LoginPage"
    )
    pdf.body_text(
        "NotificationProvider and RecordPanelProvider are created inside AppShell, so they "
        "wrap every page. AppShell also mounts RecordPanelHost, CommandBar, and CopilotChat "
        "once, beside the page outlet."
    )

    pdf.subsection_title("Key Components", keep=214)
    pdf.styled_table(
        ["Component", "File", "Purpose"],
        [
            ["AppShell", "components/AppShell.tsx", "Sidebar nav + top bar (page title, Search or create, theme switch) + main content area"],
            ["CommandBar", "components/CommandBar.tsx", "Ctrl+K dialog: find a record, go to a page, create a task or an idea"],
            ["RecordPanel", "components/RecordPanel.tsx", "The side panel (Fluent OverlayDrawer) and its self-saving fields"],
            ["PanelActions", "components/PanelActions.tsx", "Park and Deactivate buttons for the panel header"],
            ["Pill", "components/Pill.tsx", "Status and priority pills, and the menu versions that change a value in place"],
            ["Segmented", "components/Segmented.tsx", "Labelled filter control for the task type filter"],
            ["ConfirmDeactivateDialog", "components/ConfirmDeactivateDialog.tsx", '"Are you sure?" dialog for deactivating a record'],
            ["CopilotChat", "components/CopilotChat.tsx", "The rocket button and the chat window's frame. Downloads the chat the first time it is used"],
            ["CopilotChatBody", "components/CopilotChatBody.tsx", "One conversation with the Copilot Studio agent (Bot Framework Web Chat)"],
            ["LoadFailed", "components/LoadFailed.tsx", '"Couldn\'t be loaded" with Try again, and "couldn\'t be refreshed" above rows loaded earlier'],
            ["DeactivatedNotice", "components/DeactivatedNotice.tsx", "The warning with a Restore button on a deactivated record's panel"],
            ["NotesTimeline", "components/NotesTimeline.tsx", "Reusable notes with attachments"],
            ["RecordPanelHost", "panels/RecordPanelHost.tsx", "Renders the panel for the open record; one panel file per record type sits beside it"],
            ["RecordPanelContext", "context/RecordPanelContext.tsx", "The stack of open records, plus notifyDataChanged / useDataChanged"],
            ["NotificationContext", "context/NotificationContext.tsx", "Toast notifications"],
            ["ThemeContext", "context/ThemeContext.tsx", "Dark/light mode state + localStorage persistence"],
            ["listCache", "data/listCache.ts", "The shared lists: loaded once, shown at once, refreshed quietly"],
            ["records", "data/records.ts", "One entry per record type: its names, how to load, activate and deactivate it, and its lists"],
            ["useList", "hooks/useList.ts", "A page's view of one shared list: items, loading, failed, reload"],
            ["useRecord", "hooks/useRecord.ts", "The record for a side panel: from the list at once, then refreshed"],
            ["useRecordState", "hooks/useRecordState.ts", 'Restore a record, and the "deactivated" toast with Undo'],
            ["useMediaQuery", "hooks/useMediaQuery.ts", "Whether the screen is narrow (720px and under)"],
            ["useLookups", "hooks/useLookups.ts", "Account, contact, and project lists for the panel dropdowns (the shared lists)"],
            ["copilotService", "services/copilotService.ts", "Gets the chat's conversation token from the agent's token endpoint"],
            ["steadyConnection", "utils/steadyConnection.ts", "Keeps the chat's connection open across Web Chat remounts"],
            ["taskMeta", "utils/taskMeta.ts", "The one definition of status, priority, and type names, colors, and order"],
            ["dataverseService", "services/dataverseService.ts", "Centralized API layer"],
        ],
        [34, 54, 87],
    )
    pdf.ln(3)

    pdf.subsection_title("Record Side Panel")
    pdf.body_text(
        "Every record opens in the same place: a drawer on the right, over whatever page is "
        "showing."
    )
    pdf.numbered_item(
        1,
        "A page, a board card, a Home row, a parked tile, or the command bar calls "
        "openRecord({ type, id }) from useRecordPanel()"
    )
    pdf.numbered_item(
        2,
        "RecordPanelProvider puts the record on a stack. RecordPanelHost renders the panel "
        "for the record on top: TaskPanel, IdeaPanel, ProjectPanel, MeetingPanel, "
        "ImpactPanel, AccountPanel, or ContactPanel"
    )
    pdf.numbered_item(
        3,
        "The panel calls useRecord(type, id). If the record is in a shared list, it shows at "
        "once; a single-record read then refreshes it. If that refresh fails, the copy from "
        "the list stays"
    )
    pdf.numbered_item(
        4,
        "Each field saves itself. A text or date field saves on blur or Enter; a dropdown "
        "saves when a value is picked. The field calls its onSave, which PATCHes only that "
        "field"
    )
    pdf.numbered_item(
        5,
        'RecordPanel counts the saves in flight and shows "Saving..." and then "Saved" in '
        "the header. If a save fails, the field puts the old value back and a toast names "
        "the field"
    )
    pdf.numbered_item(
        6,
        "After a save, the panel calls notifyDataChanged(type). The shared lists that show "
        "that kind of record refresh quietly, so the list behind the panel is never stale"
    )
    pdf.body_text(
        "Opening a record from inside another panel (a contact from an account, for "
        "example) pushes it on the stack and shows a Back button. A deactivated record "
        "(statecode 1) opens read-only with a warning, a Restore button, and no Park or "
        "Deactivate button."
    )
    pdf.body_text(
        "There is no view mode and edit mode, and no Save button. Creating a record is the "
        'exception: each page keeps a "New" dialog with Save and Cancel.'
    )

    pdf.subsection_title("Shared Lists", keep=77)
    pdf.body_text(
        "Before December 2026 every page loaded its own list each time it was opened, behind "
        "a spinner, and the command bar loaded all seven again. Now there is one copy of each "
        "list for the whole app (data/listCache.ts)."
    )
    pdf.styled_table(
        ["Situation", "What happens"],
        [
            ["First visit to a page", "The list loads; the page shows its spinner once"],
            ["Coming back to a page", "The rows show at once. If the list is more than 30 seconds old, it is refreshed behind them"],
            ["Two places ask for the same list at once", "One request is made and both get the answer"],
            ["A record is created, changed, deactivated or restored", "notifyDataChanged(type) refreshes every list that shows that kind of record. An answer that was already on its way when the change happened is thrown away"],
            ["A load fails with nothing to show", '"The tasks couldn\'t be loaded", with Try again'],
            ["A refresh fails with rows already showing", 'The rows stay, under "The tasks couldn\'t be refreshed"'],
        ],
        [70, 105],
    )
    pdf.ln(3)
    pdf.body_text(
        "A list is described once, in data/records.ts, as a ListDef: its key, the kinds of "
        "record that should refresh it, and how to load it. Each record type has an active "
        "list and an inactive one. The inactive lists feed the Deactivated page and the "
        '"Show deactivated" switch on My Board.'
    )

    pdf.subsection_title("Deactivate and Restore")
    pdf.body_text(
        "A record is never deleted (notes are the exception). Deactivating sets statecode to "
        "1 and restoring sets it back to 0. There are three ways back:"
    )
    pdf.bullet('on the "deactivated" message, for eight seconds', bold_lead="Undo")
    pdf.bullet(
        "on the warning at the top of a deactivated record's panel",
        bold_lead="Restore"
    )
    pdf.bullet("The Deactivated page, which lists every deactivated record by kind")

    pdf.subsection_title("Small Screens and Keyboard")
    pdf.body_text(
        "At 720px wide and under, the sidebar starts closed. Opening it lays it over the "
        "page, with a dimmed backdrop, instead of squeezing the page. It closes when a page "
        "is chosen, the backdrop is tapped, or Escape is pressed. The chat window is never "
        "larger than the screen."
    )
    pdf.body_text(
        '"Skip to content" is the first Tab stop on every page. The current page is marked '
        "for screen readers, and the sidebar's open and close button has a name."
    )
    pdf.subsection_title("Command Bar")
    pdf.body_text(
        "CommandBar is one dialog for search, navigation, and quick create. Ctrl+K (Cmd+K "
        'on a Mac) or the "Search or create" box in the top bar opens it.'
    )
    pdf.bullet(
        "It searches the seven shared lists. Lists that a page has already loaded give "
        "results at once; the rest load when the bar opens"
    )
    pdf.bullet(
        "Typing filters the records by name (names that start with the text come first, at "
        "most 8 are shown) and the page and form entries by label"
    )
    pdf.bullet(
        "Typed text can be turned straight into a record: a task, a personal task, or an "
        "idea. A task is created with today's date and the Pondering status. The new record "
        "then opens in the side panel"
    )
    pdf.bullet(
        "\"New ...\" entries navigate to the record's page with ?new=true, which opens that "
        "page's New dialog"
    )

    pdf.subsection_title("Browser Storage", keep=64)
    pdf.body_text("Nothing below is stored in Dataverse. It is kept per browser in localStorage.")
    pdf.styled_table(
        ["Key", "Holds"],
        [
            ["og-central-theme", "Dark or light mode"],
            ["og-central-parking-lot", "The parked records (up to 5)"],
            ["og-board-parking-collapsed", "Whether the parking lot bar is closed"],
            ["og-board-type-filter", "The task type filter on My Board (default Work)"],
            ["og-home-type-filter", "The task type filter on Home (default All)"],
            ["og-<page>-view-mode", "List or tile view, one key per record page"],
        ],
        [68, 107],
    )
    pdf.ln(3)
    pdf.body_text(
        "The redesign stopped using og-tile-colors and the six og-dash-*-order keys. Old "
        "values are ignored."
    )

    pdf.subsection_title("API Service Layer")
    pdf.body_text(
        "All Dataverse calls route through a single apiRequest helper in dataverseService.ts:"
    )
    pdf.bullet("Acquires a fresh bearer token via the registered token provider on every call")
    pdf.bullet("Sets standard OData headers (OData-MaxVersion: 4.0, OData-Version: 4.0)")
    pdf.bullet("POST/PATCH requests include Prefer: return=representation")
    pdf.bullet("Returns parsed JSON for successful responses; null for 204")
    pdf.bullet("listRequest reads a whole list, following @odata.nextLink 500 rows at a time")
    pdf.bullet("Refuses to call any full URL that is not under the Dataverse base URL")
    pdf.bullet("Exported functions cover CRUD for all 7 entities + annotations + related records")
    pdf.bullet(
        "Each entity also has a single-record read (getAccount, getCustomer, getActionItem, "
        "getImpact, getIdea, getMeetingSummary, getProject) for the side panel"
    )
    pdf.bullet(
        "Update functions accept null for a lookup's @odata.bind value, which clears the lookup"
    )
    pdf.bullet(
        "Concurrent calls share one token request, so loading several lists at once does "
        "not open several token requests"
    )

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
        "dv-front-end                          og-portal                       Azure Static Web Apps\n"
        "npm run deploy:portal  -- copy -->    public/work/  -- push main -->  www.ohgeesolutions.com/work/\n"
        "(test, build, check)                                (GitHub Actions)"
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
            ['base: "/work/"', "vite.config.ts", "Scripts and styles are requested from the portal root and fail to load"],
            ["HashRouter", "src/App.tsx", "Refreshing or opening a link to an inner page returns a 404"],
            ["import.meta.env.BASE_URL in image paths", "src/components/CopilotChat.tsx, CopilotChatBody.tsx", "Chat images are requested from the portal root and fail to load"],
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
        "One command, from this repo, with og-portal checked out beside it on an up-to-date "
        "main:"
    )
    pdf.code_block(
        "npm run deploy:portal             # stops after the copy, and prints the git commands to publish\n"
        "npm run deploy:portal -- --push   # also commits and pushes og-portal, which publishes"
    )
    pdf.body_text(
        "scripts/deploy-to-portal.ts does this, in order, and stops at the first thing that "
        "goes wrong:"
    )
    pdf.numbered_item(
        1,
        "Checks that the portal repo is where it expects (../og-portal, or the folder named "
        "in PORTAL_REPO)"
    )
    pdf.numbered_item(2, "Runs the tests")
    pdf.numbered_item(3, "Builds (npm run build, which type-checks first)")
    pdf.numbered_item(
        4,
        "Checks the build is fit for /work (scripts/portal-build.ts): every file index.html "
        "asks for is under /work/, the sign-in and sign-out addresses both end in /work/, "
        "and no script exchanges a Direct Line secret"
    )
    pdf.numbered_item(
        5,
        "Replaces og-portal/public/work with the build, leaving out "
        "staticwebapp.config.json (it would clash with the portal's own) and bartel/ (the "
        "portal gets that page from another repo)"
    )
    pdf.numbered_item(
        6,
        "With --push: commits public/work in the portal repo, naming the commit of this "
        "repo that was built, and pushes. It refuses if the portal is not on main"
    )
    pdf.body_text(
        "The portal is not touched until steps 1 to 4 have passed. To undo a release, revert "
        "that commit in og-portal and push."
    )

    pdf.subsection_title("Environment Variables", keep=40)
    pdf.styled_table(
        ["Variable", "Purpose", "Set At"],
        [
            ["VITE_COPILOT_TOKEN_ENDPOINT", "Optional. Points the chat at another agent's token endpoint. Not a secret", ".env file (build-time)"],
            ["PORTAL_REPO", "Optional. Where the portal repo is, if not ../og-portal", "Shell, when running npm run deploy:portal"],
        ],
        [75, 55, 40],
    )
    pdf.ln(3)
    pdf.body_text(
        "None is required, and none is a secret. The dev server port is fixed at 3000 in "
        "vite.config.ts, because sign-in is only registered for that address."
    )
    pdf.body_text(
        "Azure Static Web Apps handles HTTPS enforcement, global CDN, and automatic SSL. Routes "
        "and response headers come from og-portal's staticwebapp.config.json; the copy in this "
        "repo's public/ folder is not used in production."
    )

    # ====================================================================
    # COPILOT STUDIO INTEGRATION
    # ====================================================================
    pdf.section_title("8. Copilot Studio Integration", keep=125)

    pdf.subsection_title("Architecture", keep=107)
    pdf.code_block(
        "CopilotChat (rocket button + window frame, always loaded)\n"
        "  1. User clicks rocket button\n"
        "  2. Download CopilotChatBody and Web Chat (first time only)\n"
        "         |\n"
        "         v\n"
        "CopilotChatBody (one conversation)\n"
        "  3. Acquire SSO token (MSAL)\n"
        "  4. GET a conversation token from the agent's token endpoint (no secret)\n"
        "  5. Create Direct Line connection\n"
        "  6. Create Web Chat store (answers the sign-in card)\n"
        "  7. Send startConversation event\n"
        "  8. Render Bot Framework Web Chat\n"
        "  9. Close hides the window and keeps the conversation;\n"
        "     the reset button ends it and starts a new one\n"
        "         |\n"
        "         v\n"
        "Copilot Studio token endpoint              Bot Framework Direct Line\n"
        "  *.environment.api.powerplatform.com  ->    directline.botframework.com\n"
        "         |\n"
        "         v\n"
        "Microsoft Copilot Studio Agent\n"
        "  SSO: sign-in card, answered with signin/tokenExchange\n"
        "  Greeting: startConversation event trigger",
        arrows=True
    )

    pdf.subsection_title("SSO Token Exchange Flow")
    pdf.numbered_item(1, "App acquires an Entra ID token for the agent's custom scope")
    pdf.numbered_item(
        2,
        "The agent opens the conversation with a sign-in card. The card says it will also "
        "accept a token the user already has"
    )
    pdf.numbered_item(
        3,
        "Web Chat store middleware (src/utils/signInExchange.ts) sees the card, holds it "
        "back, and sends the token in a signin/tokenExchange invoke activity"
    )
    pdf.numbered_item(4, "The agent checks the token and knows who the user is. It greets them")
    pdf.numbered_item(
        5,
        "The card is never shown. If there is no token, or the agent does not take it, the "
        "card is shown after all and the user signs in by hand"
    )
    pdf.body_text(
        "The agent requires sign-in for every conversation, so this runs each time the chat "
        "is opened or cleared. It was first run and checked on 31 December 2026 (see Copilot "
        "Agent Security in section 4). Microsoft's guidance is one app registration for the "
        "agent's sign-in and another for the page that hosts the chat; this app uses one "
        "for both, and the exchange works with it."
    )

    pdf.subsection_title("The First Question: Connecting Once", keep=30)
    pdf.body_text(
        "The agent's Dataverse tool runs as the signed-in user, so each user needs a "
        "Dataverse connection for the agent. The first time a person asks something, the "
        'agent replies "Let\'s get you connected first" with an Open connection manager '
        "link and Retry and Cancel buttons. The link opens a Copilot Studio page that lists "
        "Microsoft Dataverse and connects it with the account already signed in. The answer "
        "then arrives in the chat; Retry asks again if it does not. Later conversations go "
        "straight to the answer."
    )

    pdf.subsection_title("How the Agent Reads the Data", keep=45)
    pdf.body_text(
        "The agent has one tool, the Microsoft Dataverse MCP Server, and no knowledge "
        "sources. The tool lets it look up a table's columns, run a query, and create or "
        "update a record."
    )
    pdf.body_text(
        "Its instructions are in agent/instructions.md, word for word what is in Copilot "
        "Studio. They say which tables My Work uses and what the app's words mean:"
    )
    pdf.styled_table(
        ["The user says", "The agent reads"],
        [
            ["task, action item, to-do", "tdvsp_actionitem"],
            ["idea", "tdvsp_idea"],
            ["project", "tdvsp_project"],
            ["meeting", "tdvsp_meetingsummary"],
            ["impact", "tdvsp_impact"],
            ["account, contact", "account, contact"],
        ],
        [70, 70],
    )
    pdf.body_text(
        'They also say what "open", "overdue" and "waiting on others" mean, to ask before '
        "changing anything, to deactivate instead of delete, and to answer in short lists "
        "that fit the chat window."
    )
    pdf.body_text(
        "Two more things make the agent usable in a conversation, both found on "
        "31 December 2026:"
    )
    pdf.bullet(
        "The agent knows only the UTC date, which on a US evening is already tomorrow, and "
        "the time zone the chat sends does not reach it. So the chat puts the user's own "
        "date on every message (channelData.localDate, from src/utils/localDateStamp.ts), "
        "and one line of the instructions reads it with a formula: "
        "{Text(System.Activity.ChannelData.localDate)}. Copilot Studio works out anything "
        "between braces before the agent reads the instructions, so braces must stay out "
        "of them otherwise",
        bold_lead="What day it is."
    )
    pdf.bullet(
        "(Copilot Studio: Settings > Generative AI). With it off, Copilot Studio discards "
        "every reply that does not come straight from a Dataverse lookup, such as a "
        "question back to the user or a follow-up answered from the conversation, and the "
        'user gets "I\'m not sure how to help with that". The instructions keep the agent '
        "to the user's work",
        bold_lead='"Use general knowledge" is on'
    )
    pdf.body_text(
        "Why they are needed: Dataverse has a built-in table called Task, and the app's "
        "tasks are in a table called Action Item. With no instructions the agent searched "
        'for "tasks", found the built-in table, read it, and answered that there were '
        "none. That was found and fixed on 31 December 2026. When the instructions change, "
        "change the file and the agent together, publish the agent, and ask it "
        '"What tasks do I have?" with a task in the app.'
    )

    pdf.subsection_title("Loading on Demand", keep=45)
    pdf.body_text(
        "Bot Framework Web Chat is about two thirds of the app's code. It is in its own "
        "file, which the browser fetches only when the rocket is first clicked (or a moment "
        "earlier, when the pointer or the keyboard reaches the rocket)."
    )
    pdf.styled_table(
        ["", "Before", "After"],
        [
            ["Downloaded when the app opens", "5.1 MB (1.29 MB compressed)", "1.6 MB (0.43 MB compressed)"],
            ["Downloaded when the chat is first opened", "nothing more", "3.5 MB (0.87 MB compressed)"],
        ],
        [70, 50, 50],
    )
    pdf.ln(3)
    pdf.body_text(
        "If the chat file can't be fetched, the failure stays inside the chat window: it "
        "says the assistant couldn't be loaded and offers to reload the page, and the rest "
        "of the app carries on. This happens when a new version is published while a page "
        "is open, because the file that page asks for is no longer on the server. An error "
        "boundary (ChatGuard in CopilotChat.tsx) handles it. Without one, the failed fetch "
        "would blank the whole app."
    )

    pdf.subsection_title("Keeping the Connection Steady")
    pdf.body_text(
        "Web Chat stops listening and ends its connection whenever it is removed from the "
        "page. In development, React removes and re-adds every new component once, to "
        "surface bugs. That first removal used to land in the middle of connecting and left "
        "the chat stuck. steadyConnection gives Web Chat a stand-in: the real connection is "
        "opened once, Web Chat's request to end it is ignored, and CopilotChatBody ends it "
        "when the conversation is over."
    )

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
    pdf.bullet(
        "nothing is smaller than 12px. Muted and secondary text is set for a contrast of at "
        "least 4.5:1 on page, card, and board-column backgrounds (dark: #a3a9b8, #8b92a5, "
        "#7f8698; light: #5c6377 for the most muted text)",
        bold_lead="Text:"
    )

    pdf.subsection_title("Color")
    pdf.body_text(
        "There is one accent color: the brand blue. Pages, icons, and list borders have no "
        "color of their own. Color is used only where it carries meaning:"
    )
    pdf.bullet(
        "in the sidebar, primary buttons, and links use the brand blue",
        bold_lead="The current page"
    )
    pdf.bullet(
        "use the colors below, always with the name beside them",
        bold_lead="Status and priority"
    )
    pdf.bullet("are red", bold_lead="Overdue dates")
    pdf.styled_table(
        ["Value", "Color", "Hex"],
        [
            ["Status: Pondering", "Gray", "#9ca3af"],
            ["Status: In progress", "Blue", "#4a9eff"],
            ["Status: Pending comm.", "Amber", "#f59e0b"],
            ["Status: On hold", "Purple", "#a78bfa"],
            ["Status: Wrapping up", "Cyan", "#06b6d4"],
            ["Status: Complete", "Green", "#3dd68c"],
            ["Priority: Low", "Gray", "#9ca3af"],
            ["Priority: Eh", "Blue", "#4a9eff"],
            ["Priority: High", "Amber", "#f59e0b"],
            ["Priority: Top priority", "Red", "#ef4444"],
        ],
        [94, 37, 44],
    )
    pdf.ln(3)
    pdf.body_text(
        "These values, the short names, and the display order live in "
        "src/utils/taskMeta.ts. No page defines its own copy."
    )

    pdf.subsection_title("Pills")
    pdf.body_text(
        "Pill.tsx draws status and priority as a small pill: a colored dot and the name. "
        "Only High and Top priority get a tinted background. StatusChoice and "
        "PriorityChoice are the same pills with a menu, used where a value can be changed "
        "without opening the record (Tasks, Personal, Ideas for priority, Home, My Board)."
    )

    pdf.subsection_title("DataGrid List View Pattern")
    pdf.body_text("All 8 entity pages use a consistent pattern:")
    pdf.bullet("Fluent UI DataGrid inside a Card wrapper")
    pdf.bullet('Card: padding: "0px", overflow: "hidden", 1px neutral border')
    pdf.bullet("No title block inside the page; the top bar shows the page name")
    pdf.bullet("Status and priority as pills; other choice fields as plain pills")
    pdf.bullet("Clickable name links opening the record in the side panel")
    pdf.bullet("One action button per row: deactivate (archive box icon)")
    pdf.bullet(
        "in each page's toolbar switching between DataGrid (list) and 220px tile cards. "
        "View preference persisted to localStorage per page.",
        bold_lead="List/tile view toggle"
    )

    pdf.subsection_title("Home")
    pdf.body_text(
        "The home page (/) fetches all active action items once via getActionItems() and "
        "works out everything in the browser. The page is capped at 1120px wide, so the "
        "filter lines up with the lists. It has two tabs."
    )
    pdf.body_text(
        "Today shows the date, a one-sentence headline, a task type filter, and up to four lists:"
    )
    pdf.bullet("the date is before today", bold_lead="Overdue:")
    pdf.bullet("the date is today or within the six days after", bold_lead="Next 7 days:")
    pdf.bullet("top priority tasks not already listed", bold_lead="Top priority:")
    pdf.bullet(
        "tasks with the status Pending comm. or On hold, not already listed",
        bold_lead="Waiting on others:"
    )
    pdf.body_text(
        "A task appears once, in the first list it fits. Completed tasks are left out. Each "
        "row has a Mark complete button, the name (opens the side panel), the account, the "
        "date, and status and priority pills that change the value in place. Changes show "
        "at once and are put back if the save fails."
    )
    pdf.body_text(
        "Insights (Insights.tsx) holds the figures and charts, computed from all active tasks:"
    )
    pdf.bullet("Tasks, Complete, In progress, High or top priority", bold_lead="Figures:")
    pdf.bullet("SVG ring with one segment per status and a legend", bold_lead="Status:")
    pdf.bullet("Horizontal bar chart by priority level", bold_lead="Priority:")
    pdf.bullet("Horizontal bar chart for Work, Personal, and Learning", bold_lead="Task type:")
    pdf.bullet("Horizontal bar chart showing the top 8 accounts", bold_lead="Tasks by account:")
    pdf.body_text(
        "The bar charts use Recharts with isAnimationActive={false}; with animation on, the "
        "bars did not draw until a re-render. Status and priority keep their own colors; "
        "the type and account bars use the accent color."
    )

    pdf.subsection_title("My Board Layout")
    pdf.body_text(
        "The board page (/board) is a status board for action items. It fills the viewport "
        "height."
    )
    pdf.bullet(
        'a task type filter (Work, Personal, Learning, All), a "Show deactivated" switch, '
        "and a task count",
        bold_lead="Toolbar:"
    )
    pdf.bullet(
        "a collapsible bar spanning the full width above the columns, showing up to 5 "
        "parked records of any type as 208px-wide tiles. Tiles can be dragged to reorder "
        "them. The collapsed state is persisted to localStorage",
        bold_lead="Parking lot:"
    )
    pdf.bullet(
        "six, one per status, in workflow order (Pondering, In progress, Pending comm., On "
        "hold, Wrapping up, Complete). The grid is repeat(6, minmax(168px, 1fr)), so all "
        "six fit without sideways scrolling on a laptop. Each has a header (color dot + "
        "name + count) and its own scrolling card list",
        bold_lead="Columns:"
    )
    pdf.bullet(
        'name, date, account, a priority pill, and a "..." menu (Move to, Park, '
        "Deactivate). Cards are sorted by priority, then date",
        bold_lead="Cards:"
    )
    pdf.bullet(
        "native HTML5. Dropping a card on another column changes its status: the card moves "
        "at once, the PATCH follows, and the card goes back if the PATCH fails. Dropping a "
        "card on the parking lot parks it (the bar opens if it was collapsed). The card "
        'name and the parked tile name are Link as="span" (role button, Enter opens), '
        "because a real <button> inside a draggable card blocks dragging in some browsers",
        bold_lead="Drag-and-drop:"
    )
    pdf.bullet(
        "an inline box at the top of each column creates a task with that column's status, "
        "the filtered type, and today's date",
        bold_lead="Add task:"
    )
    pdf.bullet(
        "loads getActionItems(1). The cards are read-only: no drag, no menus, no Add task",
        bold_lead="Show deactivated:"
    )
    pdf.body_text(
        "Removed in the redesign: the Projects and Ideas columns, the quick-create chips "
        "and their dialogs, hand-ordering of cards within a column, hover tooltips on "
        "tiles, and the one-letter type and active/inactive toggles."
    )

    pdf.subsection_title("Tile Colors (Removed)")
    pdf.body_text(
        "Tiles used to show colored dot pickers on hover, backed by src/utils/tileColors.ts "
        "and src/components/TileColorPicker.tsx. On tasks and ideas a dot changed the "
        "Dataverse priority; on projects and parked items it only stored a color in "
        "localStorage. Both files are deleted. Priority is now changed through the priority "
        "pill, and tiles are not tinted."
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
