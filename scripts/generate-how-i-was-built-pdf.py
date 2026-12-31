"""
Generate how-i-was-built.pdf from hardcoded content.
The content mirrors docs/HOW-I-WAS-BUILT.md: when one changes, update the other.
Uses fpdf2 -- no external dependencies beyond what's already installed.

Usage: python scripts/generate-how-i-was-built-pdf.py
Output: docs/pdf/how-i-was-built.pdf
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
QUOTE_BORDER = (74, 158, 255)

RED     = (248, 113, 113)
PURPLE  = (167, 139, 250)
AMBER   = (245, 158, 11)
CYAN    = (34, 211, 238)
GREEN   = (61, 214, 140)


class HowBuiltPDF(FPDF):
    def __init__(self):
        super().__init__(orientation="P", unit="mm", format="Letter")
        self.set_auto_page_break(auto=True, margin=25)

    def header(self):
        if self.page_no() == 1:
            return
        self.set_font("Helvetica", "I", 8)
        self.set_text_color(*LIGHT)
        self.cell(0, 6, sanitize_text("My Work -- How I Was Built"), align="L")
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

    def phase_box(self, phase_num, title, intro, items):
        """Draw a phase: an intro line, then labeled items (text, or a list of bullets)."""
        if self.will_page_break(45):
            self.add_page()
        self.ln(2)
        self.set_font("Helvetica", "B", 12)
        self.set_text_color(*ACCENT)
        self.multi_cell(0, 7, sanitize_text(f"Phase {phase_num}: {title}"),
                        align="L", new_x="LMARGIN", new_y="NEXT")
        self.ln(1)
        self.body_text(intro)

        for label, content in items:
            if self.will_page_break(16):
                self.add_page()
            self.set_font("Helvetica", "B", 9)
            self.set_text_color(*MED)
            self.cell(0, 5, sanitize_text(label), new_x="LMARGIN", new_y="NEXT")
            if label == "Prompt pattern:":
                self.blockquote(content)
            elif isinstance(content, list):
                for entry in content:
                    self.bullet(entry, indent=4)
            else:
                self.body_text(content)
        self.ln(2)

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


def build_pdf():
    pdf = HowBuiltPDF()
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
    pdf.cell(0, 10, "How I Was Built", align="C", new_x="LMARGIN", new_y="NEXT")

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
        "The story of how My Work was built -- from first prompt to production app. "
        "A React SPA built through conversations with Claude Code."
    ), align="C")

    # ====================================================================
    # THE SHORT VERSION
    # ====================================================================
    pdf.add_page()
    pdf.section_title("The Short Version")

    pdf.body_text(
        "My Work is a React single-page application built almost entirely through conversations "
        "with Claude Code. The human (O'G) provided direction, design taste, and Dataverse domain "
        "knowledge. Claude wrote the code, built the components, and iterated on the design. The "
        "result is an internal business tool that manages customer data in Microsoft Dataverse "
        "with a custom UI, dark/light theming, and an embedded Copilot Studio AI assistant."
    )

    pdf.callout_box(
        "Bottom Line",
        "One person + one AI coding assistant = a production React app with 7 entity pages, "
        "a feature-rich dashboard, notes with attachments, dark/light theming, Azure AD auth, "
        "and an embedded AI chat widget. No team. No sprints. Just conversations."
    )

    # ====================================================================
    # THE STACK DECISION
    # ====================================================================
    pdf.section_title("The Stack Decision")

    pdf.subsection_title("Why React + Dataverse?")
    pdf.body_text(
        "O'G is a Microsoft technical seller. The data already lived in Dataverse (accounts, "
        "contacts, tasks, ideas, impacts, projects, meeting summaries). The question was: build a "
        "custom front-end that's cleaner and more opinionated than a model-driven app, or keep "
        "using the out-of-the-box experience?"
    )
    pdf.body_text(
        "The answer: build a custom React SPA. It serves double duty -- a real daily-driver tool "
        "and a reference architecture for enterprise customers evaluating React + Dataverse + "
        "Azure Static Web Apps."
    )

    pdf.subsection_title("Why Fluent UI v9?")
    pdf.body_text(
        "Microsoft's own design system. Consistent with the platform story, and the DataGrid "
        "component handles the tabular data patterns well. The entire app uses Fluent UI "
        "components -- no mixing of component libraries."
    )

    pdf.subsection_title("Why Azure Static Web Apps?")
    pdf.body_text(
        "Zero server management, global CDN, automatic SSL, SPA routing built in. For a "
        "client-side-only app that talks directly to Dataverse, there's no need for a backend "
        "server. The app originally had its own Static Web App; it now ships inside the og-portal "
        "site (see Phase 15)."
    )

    # ====================================================================
    # HOW IT WAS BUILT
    # ====================================================================
    pdf.section_title("How It Was Built")

    pdf.phase_box(
        1, "Foundation",
        "The first conversations established the core architecture:",
        [
            ("Prompt pattern:", (
                '"Create a React SPA with MSAL authentication that connects to Dataverse Web API"'
            )),
            ("Result:", (
                "App.tsx with provider hierarchy (MSAL -> Theme -> Fluent -> Router), "
                "dataverseService.ts with the apiRequest helper, msalConfig.ts with Azure AD settings"
            )),
            ("Key decision:", (
                "Token provider pattern -- TokenProviderSetup gates the entire app until the "
                "Dataverse token is ready. Every API call gets a fresh token via the registered "
                "provider function."
            )),
        ],
    )

    pdf.phase_box(
        2, "Entity Pages",
        "Each entity page followed the same pattern, built one at a time:",
        [
            ("Prompt pattern:", (
                '"Add a Tasks page with DataGrid showing all action items, with create/edit/view '
                'dialogs"'
            )),
            ("Result:", (
                "7 entity pages (Accounts, Contacts, Tasks, Ideas, Projects, Impacts, Meeting "
                "Summaries) all following the same conventions"
            )),
            ("Key decision:", (
                "Inline edit pattern -- view dialogs double as edit dialogs via an isEditing toggle. "
                "No separate edit page or modal. This kept the code simple and the UX fast."
            )),
        ],
    )

    pdf.phase_box(
        3, "Dashboard (now My Board)",
        "The board page went through the most iterations:",
        [
            ("Started as:", (
                "Simple card grid with counts"
            )),
            ("Evolved to:", (
                "Quick create bar + parking lot strip + projects strip + work tile grid + right "
                "sidebar with tabbed Ideas and Pinned Notes, then reorganized into a four-column "
                "kanban layout (Parking Lot | Work | Projects | Ideas). Later renamed from "
                '"Dashboard" to "My Board" (/board) when a new analytics dashboard was added as the '
                "home page."
            )),
            ("Key decisions:", [
                "Inline view/edit dialogs on the board (clicking an action item, idea, or project "
                "opens its full dialog without navigating away)",
                "Parking lot for bookmarking (localStorage, max 5 items)",
                "Tile-based layout instead of lists (160px tiles for strips, 3-per-row grid for work)",
                "Ideas moved from a main-area strip to a tabbed right sidebar (alongside pinned "
                "notes) for better use of space, then later to its own dedicated column",
                "Projects strip added to the main area, giving projects first-class board visibility",
            ]),
        ],
    )

    pdf.phase_box(
        4, "Design System",
        "The visual identity emerged through iteration:",
        [
            ("Started with:", (
                "Default Fluent UI theming (Microsoft blue)"
            )),
            ("Evolved to:", (
                "Custom ogBrand palette based on #4a9eff, Inter font everywhere, subtle 1px borders "
                "over shadows, lowercase monospace section headers, accent-colored DataGrid left "
                "borders"
            )),
            ("Key decisions:", [
                "Dark theme as the primary experience (#0a0c10 background)",
                "Each entity type gets its own accent color (red for tasks, purple for ideas, amber "
                "for impacts, etc.)",
                "Cards: 8px radius, 1px border, no box shadow, hover = bg color change (no "
                "translateY)",
            ]),
        ],
    )

    pdf.phase_box(
        5, "Copilot Integration",
        "Adding the AI assistant:",
        [
            ("Prompt pattern:", (
                '"Add a floating chat widget connected to Copilot Studio via Direct Line with SSO"'
            )),
            ("Result:", (
                "CopilotChat.tsx with Bot Framework Web Chat, SSO token exchange middleware, rocket "
                "icon button"
            )),
            ("Key decisions:", [
                "Rocket icon as the chat trigger (matches the favicon)",
                "SSO token exchange so users never see a sign-in card",
                "Direct Line secret in .env (build-time), exchanged for conversation token at runtime",
            ]),
        ],
    )

    pdf.phase_box(
        6, "Notes & Attachments",
        "The NotesTimeline component:",
        [
            ("Prompt pattern:", (
                '"Add a notes timeline to accounts, tasks, ideas, and projects with file attachments '
                'and pinning"'
            )),
            ("Result:", (
                "Shared NotesTimeline component with add/delete/pin/download capabilities"
            )),
            ("Key decision:", (
                "Polymorphic annotations table in Dataverse -- one table handles notes for all entity "
                "types via the objectid lookup"
            )),
        ],
    )

    pdf.phase_box(
        7, "Tile Tooltips",
        "Adding discoverability to the compact dashboard tiles:",
        [
            ("Prompt pattern:", (
                '"Add Fluent UI Tooltip components on all dashboard tiles so hovering shows the full '
                'record details"'
            )),
            ("Result:", (
                "All work, project, and parking lot tiles wrapped with Fluent UI Tooltip (withArrow, "
                "showDelay={400}). Each tooltip shows the full details that get truncated on the "
                "small tile."
            )),
            ("Key decisions:", [
                "Work tile tooltips show name, description (4-line clamp), date, account, status, and "
                "priority",
                "Project tile tooltips show name, description, and account",
                "Parking lot tile tooltips show name and entity type",
                'Positioning varies: "above" for work tiles, "below" for projects and parking lot to '
                "avoid overlapping content above/below",
                "400ms delay prevents tooltips from firing on casual mouse movement",
            ]),
        ],
    )

    pdf.phase_box(
        8, "Dashboard Status Badges & Priority Order",
        "Improving tile information density and dropdown UX:",
        [
            ("Prompt pattern:", (
                '"Add status pill badges to dashboard work tiles and reorder priority dropdowns"'
            )),
            ("Result:", (
                "Work tiles now show a colored status pill badge at bottom-right (Pondering, In "
                "Progress, Pending Comm., On Hold, Wrapping Up) using the same <span> "
                "renderBadge-style pills as entity page DataGrids. Top Priority and Overdue "
                "indicators were also converted from Fluent UI Badge components to the same pill "
                "style for visual consistency. A taskPriorityOrder array was added to types/index.ts "
                "to control dropdown display order across the app."
            )),
            ("Key decisions:", [
                "Status badges use short labels (statusShortLabels) and matching colors "
                "(statusColors) defined in Dashboard.tsx",
                "All pill badges (status, Top Priority, Overdue) now use the same consistent <span> "
                "style: semi-transparent colored background, 9px font, 4px border-radius",
                "Priority dropdown order changed to ascending severity: Low, Eh, High, Top Priority "
                "(top priority moved to last/bottom position instead of third)",
                "taskPriorityOrder array is the single source of truth for dropdown order, used by "
                "Tasks, Dashboard, Accounts, and Personal pages",
            ]),
        ],
    )

    pdf.phase_box(
        9, "View Toggles & Chat Reset",
        "Improving page flexibility and chat UX:",
        [
            ("Prompt pattern:", (
                '"Add list/tile view toggle to Tasks and Personal pages, and a reset button to '
                'Copilot chat"'
            )),
            ("Result:", (
                "Tasks page now has a toolbar toggle switching between DataGrid (list) and 220px tile "
                "cards. Personal page got a page header, search box, and its own list/tile toggle "
                "(DataGrid with cyan border vs. tile grid). CopilotChat gained a reset/clear button "
                "(ArrowReset24Regular icon) in the chat header that tears down the Direct Line "
                "connection and starts a fresh conversation. Dashboard right sidebar font sizes "
                "normalized to 11px."
            )),
            ("Key decisions:", [
                "View mode preferences persisted to localStorage (og-tasks-view-mode, "
                "og-personal-view-mode) so users keep their preferred layout across sessions",
                "Tasks defaults to list, Personal defaults to tiles -- matching each page's primary "
                "use case",
                "Chat reset fully tears down and rebuilds the Direct Line connection rather than just "
                "clearing messages, ensuring a clean state",
            ]),
        ],
    )

    pdf.phase_box(
        10, "Universal View Toggles, Dashboard Drag-and-Drop & Work/Personal Toggle",
        "Expanding interactivity across the app:",
        [
            ("Prompt pattern:", (
                '"Add list/tile view toggle to all entity pages, drag-and-drop on the dashboard, and '
                'a work/personal toggle on the work column"'
            )),
            ("Result:", (
                "All 8 entity pages (Tasks, Personal, Ideas, Projects, Contacts, Impacts, Accounts, "
                "Meeting Summaries) now have a list/tile view toggle in the toolbar switching between "
                "DataGrid and 220px tile cards. Dashboard columns support drag-and-drop: items can be "
                "dragged from Work/Projects/Ideas into the Parking Lot, and items within any column "
                "can be reordered. A w/p toggle in the Work column header switches between work and "
                "personal action items."
            )),
            ("Key decisions:", [
                "View preference persisted to localStorage per page so each page remembers the user's "
                "choice independently",
                "Drag-and-drop uses HTML5 drag events for zero-dependency implementation",
                "Custom column ordering persisted to localStorage so reordering survives page "
                "refreshes",
                "Work/personal toggle is a small inline button in the column header rather than a "
                "dropdown, keeping the dashboard compact",
            ]),
        ],
    )

    pdf.phase_box(
        11, "Tile Color-Coding, Idea Priority & Project Lookups",
        "Adding visual priority to tiles and expanding entity relationships:",
        [
            ("Prompt pattern:", (
                '"Add colored priority dots to tiles that update Dataverse priority on click, plus '
                'new fields for ideas (priority, project) and meeting summaries (project)"'
            )),
            ("Result:", (
                "New TileColorPicker component renders 4 colored dots + clear button on tile hover "
                "(top-right corner). Two operational modes: priority-driven (Tasks, Ideas, Personal "
                "-- writes tdvsp_priority to Dataverse) and localStorage-driven (Projects, Parking "
                "Lot -- visual-only via og-tile-colors). Ideas gained tdvsp_priority (choice) and "
                "tdvsp_Project (project lookup) fields. Meeting Summaries gained tdvsp_Project "
                "(project lookup). All new fields wired through types, service layer, OData queries, "
                "and new/edit/view forms. docs/SESSION-PROMPTS.md added as a reusable prompt "
                "collection."
            )),
            ("Key decisions:", [
                "Tile background tints use semi-transparent RGBA colors (rgba(..., 0.12)) so they "
                "work in both dark and light themes",
                "CSS .tile-color-picker rule handles hover visibility (opacity 0 -> 1) rather than "
                "React state, keeping the component simple",
                "Priority dots on entity pages (Tasks, Ideas, Personal, Projects) appear on tile "
                "views only, not DataGrid rows",
                "Color-to-priority mapping in tileColors.ts is the single source of truth for both "
                "directions (color->priority and priority->color)",
                "Pages without tile colors (Accounts, Contacts, Impacts, MeetingSummaries) were "
                "intentionally excluded -- they don't have a natural priority concept",
            ]),
        ],
    )

    pdf.phase_box(
        12, "Learning Task Type, Sidebar Reorg & Summaries -> Meetings Rename",
        "Adding a third task type and reorganizing navigation:",
        [
            ("Prompt pattern:", (
                '"Add Learning as a third task type, reorganize the sidebar, rename summaries to '
                'meetings"'
            )),
            ("Result:", (
                "New Learning task type (468510002) added to types, Tasks page filter "
                "(Work/Personal/Learning/All), and Dashboard work column (w/p/l toggle). Sidebar "
                "reorganized: personal moved before ideas in the activity section, summaries renamed "
                'to "meetings" and moved from core to activity section. All UI labels updated from '
                '"summaries" to "meetings" (MeetingSummaries page header, search placeholder, '
                "dialogs, Accounts view dialog, Dashboard quick create/dialogs). Dashboard quick "
                "create bar now has separate task/personal/learning buttons that pre-set the task "
                'type, plus a "meeting" button replacing "summary". Work filter changed from !== '
                "personal to === work to correctly exclude learning items."
            )),
            ("Key decisions:", [
                "Three dedicated quick create buttons (task/personal/learning) pre-set the "
                "tdvsp_tasktype field instead of requiring users to pick from a dropdown in the form",
                "Dashboard work column accent color changes dynamically: red for work, cyan for "
                "personal, purple for learning",
                "HatGraduation icon chosen for learning to distinguish it visually from work "
                "(Briefcase) and personal (Home)",
                '"Meetings" label is more intuitive than "summaries" for the sidebar -- the page '
                "component filename (MeetingSummaries.tsx) stays unchanged to avoid refactoring churn",
            ]),
        ],
    )

    pdf.phase_box(
        13, "Analytics Dashboard & My Board Split",
        "Splitting the home page into an analytics dashboard and a separate kanban board:",
        [
            ("Prompt pattern:", (
                '"Create an analytics/insights dashboard as the new home page, move the existing '
                'kanban-style dashboard to /board as My Board"'
            )),
            ("Result:", (
                "New Dashboard.tsx at / renders KPI cards (Total Items, Completion Rate, In Progress, "
                "High/Top Priority), SVG donut chart for status breakdown, horizontal bar charts for "
                "priority distribution and items by account, and a stacked bar + individual bars for "
                "task types. All data computed client-side from getActionItems(). Quick create bar "
                "buttons now navigate to entity pages with ?new=true instead of opening inline "
                "dialogs. Previous Dashboard component renamed to MyBoard (exported from MyBoard.tsx) "
                "at /board, retaining the 4-column layout, inline quick-create dialogs, "
                "drag-and-drop, parking lot, and inline view/edit dialogs. Sidebar reorganized with a "
                'new "insights" section containing "dashboard" (Home icon, /) and "my board" (Grid '
                "icon, /board). CSS additions: @keyframes dashCardIn for card entrance animations "
                "with staggered delays, and dash-bg class for a subtle dot-grid background pattern."
            )),
            ("Key decisions:", [
                "Pure SVG donut chart (no charting library) keeps the dependency footprint at zero -- "
                "the ring segments are <circle> elements with strokeDasharray/strokeDashoffset "
                "animations",
                "Dashboard quick create buttons navigate rather than open inline dialogs, keeping the "
                "analytics page read-only and simple",
                "My Board retains all the inline quick-create, drag-and-drop, and view/edit dialog "
                "functionality from the original dashboard",
                'Sidebar width increased from 168px to 188px to accommodate the new "insights" '
                "section label",
                "Card entrance animation is subtle (6px translateY fade-in, 0.3s) with staggered "
                "delays up to 0.16s to avoid feeling sluggish",
            ]),
        ],
    )

    pdf.phase_box(
        14, "Board UX Overhaul -- Parking Lot Bar, All Filter, Active/Inactive Toggle & Project Actions",
        "Refining the My Board layout and adding data filtering capabilities:",
        [
            ("Prompt pattern:", (
                '"Add project deactivate/park buttons, all-tasks filter, change personal icon to '
                "Sparkle, convert parking lot from column to horizontal bar, add active/inactive "
                'toggle per board column"'
            )),
            ("Result:", (
                "Five interconnected changes to the board experience. (1) Projects column tiles now "
                "have deactivate (trash) and park (car) action buttons, matching the pattern used by "
                "work items and ideas. deactivateProject imported and wired into the confirmation "
                'dialog handler. (2) The w/p/l toggle gained an "a" (all) option showing all task '
                "types combined, with blue #4a9eff accent, CheckboxChecked24Filled icon, and its own "
                "localStorage ordering key og-dash-all-order. (3) The Personal icon changed from "
                "Home24Filled/Home20Regular to Sparkle24Filled/Sparkle20Regular across all files: "
                "AppShell (sidebar + page icon), MyBoard (column header + quick create), Dashboard "
                "(task type icon + quick create), and Personal (page header). (4) The Parking Lot was "
                "converted from a vertical column (the leftmost of 4) to a horizontal collapsible bar "
                "spanning above the remaining 3 columns, with 200px-wide tiles flowing horizontally, "
                "a chevron toggle persisted to localStorage (og-board-parking-collapsed), and "
                "auto-expand on drag-over when collapsed. The board layout changed from 4 columns to "
                "3. (5) Each board column header gained an A/I toggle pill for switching between "
                "active (statecode eq 0) and inactive (statecode eq 1) records. The service functions "
                "getActionItems, getIdeas, and getProjects now accept an optional statecode parameter "
                "defaulting to 0, so all other pages are unaffected."
            )),
            ("Key decisions:", [
                "Parking lot as a horizontal bar saves horizontal space and gives more room to the "
                "three content columns. The collapsible design lets users hide it when not needed.",
                'The "all" filter addresses the use case of wanting to see every task regardless of '
                "type, useful for a quick scan of everything outstanding.",
                "Sparkle icon for personal items provides better visual distinction from Dashboard's "
                "Home icon, which was previously used for both.",
                "The A/I inactive toggle is column-local state (not global), so you can view inactive "
                "projects while keeping work items on active, useful for reviewing what's been "
                "completed.",
                "Service function statecode parameter defaults to 0, meaning zero changes needed on "
                "entity pages that already call these functions.",
            ]),
        ],
    )

    pdf.phase_box(
        15, "Moving Under og-portal",
        "In April 2026, My Work moved from its own Static Web App to a path on the portal site:",
        [
            ("Prompt pattern:", (
                '"Combine the sites into one at ohgeesolutions.com, with og-portal as the main site"'
            )),
            ("Result:", (
                "My Work is served at /work/ on the portal. This repo stays the source, and its "
                "compiled build is copied into og-portal, which deploys it. The old Static Web App is "
                "parked for rollback."
            )),
            ("Key decisions:", [
                "Copy the build instead of merging the repos, so a problem in My Work doesn't break a "
                "portal deploy.",
                "Switch from BrowserRouter to HashRouter. A Static Web App allows only one fallback "
                "page, and the portal already uses it. The cost is a # in the URLs.",
                "Leave /work/* out of the portal's sign-in, so users sign in once, through MSAL.",
            ]),
            ("Lesson:", (
                "The MSAL redirect URI has to include /work/. With only the site origin, sign-in "
                "returned to the portal home page, where MSAL isn't loaded, and users looped back to "
                "the login page."
            )),
        ],
    )

    # ====================================================================
    # DESIGN PRINCIPLES
    # ====================================================================
    pdf.section_title("Design Principles")

    pdf.body_text("These emerged through building, not from a design doc:")
    pdf.numbered_item(
        1,
        "-- Edit in place, create from the dashboard, view details in dialogs. Minimize page "
        "transitions.",
        bold_lead="Inline over navigate"
    )
    pdf.numbered_item(
        2,
        "-- All records set statecode: 1 instead of being deleted. Fetch queries filter by "
        "statecode eq 0. Annotations are the exception (actual deletion).",
        bold_lead="Deactivate, don't delete"
    )
    pdf.numbered_item(
        3,
        "-- Nav labels, panel titles, section headers. The app has a deliberate lowercase "
        "aesthetic.",
        bold_lead="Lowercase everything"
    )
    pdf.numbered_item(
        4,
        "-- Subtle 1px borders define surfaces. No drop shadows, no floating cards.",
        bold_lead="Borders over shadows"
    )
    pdf.numbered_item(
        5,
        "-- Every save/update/deactivate shows a spinner on the button and disables it. Toast "
        "notifications on success/error.",
        bold_lead="Save feedback"
    )

    # ====================================================================
    # TOOLS USED
    # ====================================================================
    pdf.section_title("Tools Used")

    pdf.styled_table(
        ["Tool", "Role"],
        [
            ["Claude Code", "Primary developer -- wrote all application code"],
            ["VS Code", "Editor (via Claude Code CLI)"],
            ["npm", "Package management"],
            ["React 19", "UI framework"],
            ["TypeScript", "Type safety"],
            ["Fluent UI v9", "Component library"],
            ["MSAL.js", "Azure AD authentication"],
            ["Dataverse Web API", "Backend data"],
            ["Azure Static Web Apps", "Hosting (through og-portal)"],
            ["Copilot Studio", "AI assistant agent"],
            ["Bot Framework Web Chat", "Chat widget"],
            ["Inter (Google Fonts)", "Typography"],
        ],
        [73, 97],
    )
    pdf.ln(3)

    # ====================================================================
    # LESSONS LEARNED
    # ====================================================================
    pdf.section_title("Lessons Learned")

    pdf.numbered_item(
        1,
        '"Task Priority" is tdvsp_priority, not tdvsp_taskpriority. An invalid field in $select '
        "returns a 400 and the whole list appears empty.",
        bold_lead="Dataverse field names don't match display names."
    )
    pdf.numbered_item(
        2,
        "Gating the app behind TokenProviderSetup prevents any API call from firing before auth "
        "is ready. Every call gets a fresh token -- no stale token bugs.",
        bold_lead="The token provider pattern is essential."
    )
    pdf.numbered_item(
        3,
        "One dialog with an isEditing toggle is less code and better UX than separate view/edit "
        "modes. But you have to reset isEditing and editingId when the dialog closes, or edit "
        "state leaks between records.",
        bold_lead="Inline edit is simpler than separate forms."
    )
    pdf.numbered_item(
        4,
        "This is fine for a single-user tool but wouldn't scale to multi-device. If needed, these "
        "could be moved to Dataverse user settings.",
        bold_lead="localStorage features (parking lot, pinned notes) are per-browser."
    )
    pdf.numbered_item(
        5,
        "The secret is in the JavaScript bundle. Exchanging it immediately for a conversation "
        "token limits the exposure, but it's not truly secret. Acceptable for an internal tool.",
        bold_lead="Direct Line secrets in SPAs are inherently visible."
    )
    pdf.numbered_item(
        6,
        "Getting surface colors, borders, and text contrast right in dark mode takes more "
        "iteration than light mode. The ogDarkTheme tokens required comprehensive overrides.",
        bold_lead="Dark theme is harder than light theme."
    )
    pdf.numbered_item(
        7,
        "Dashboard KPI/chart cards and My Board columns/tiles all use backdrop-filter: blur(14px) "
        "saturate(140%) layered over --glass-bg. The variables live in src/index.css under "
        '[data-theme="dark"] and [data-theme="light"], and ThemeContext writes data-theme onto '
        "<html> in its effect so the glass tokens flip in lockstep with the Fluent theme.",
        bold_lead="Glassmorphism needs theme-aware CSS vars, not static rgba."
    )
    pdf.numbered_item(
        8,
        "Priority distribution, task types, and items-by-account are horizontal <BarChart> with "
        "per-bar <Cell> colors, LabelList counts, animationDuration={700}, and a glassmorphism "
        "<Tooltip> (contentStyle reuses --glass-bg-strong). The existing animated SVG donut for "
        "status breakdown was kept -- swapping it for a Recharts <PieChart> would have been churn "
        "for no gain.",
        bold_lead="Recharts for the Dashboard, SVG for the donut."
    )
    pdf.numbered_item(
        9,
        "Wrapping kanban tiles in motion.div broke the native HTML5 drag handlers at compile time "
        "-- framer-motion narrows those event props to its pan-gesture signature. Fix: annotate "
        "the handler param as (e: any). Runtime is unchanged because native HTML5 drag fires "
        "regardless of framer's gesture subscription.",
        bold_lead="Framer Motion overrides onDragStart / onDragEnd types."
    )
    pdf.numbered_item(
        10,
        'Adding borderColor: "string" inside a nested :hover selector triggers TS2322: Type '
        "'string' is not assignable to type 'undefined' when the parent rule uses the border "
        "long-form. Drop borderColor from :hover and keep just backgroundColor + transform.",
        bold_lead="Griffel :hover + borderColor quirk."
    )

    # ====================================================================
    # OUTPUT
    # ====================================================================
    out_dir = os.path.join(os.path.dirname(__file__), "..", "docs", "pdf")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, "how-i-was-built.pdf")
    pdf.output(out_path)
    print(f"PDF generated: {os.path.abspath(out_path)}")


if __name__ == "__main__":
    build_pdf()
