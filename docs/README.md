# My Work — Documentation

## Docs

| Document | Description |
|----------|-------------|
| [ARCHITECTURE.md](ARCHITECTURE.md) | System design, tech stack, auth flow, data architecture, deployment |
| [USER-GUIDE.md](USER-GUIDE.md) | End-user guide -- navigation, home, my board, the record side panel, search and create, notes, theme, Copilot |
| [FAQ.md](FAQ.md) | Frequently asked questions -- auth, data, home and my board, editing records, chat, development |
| [HOW-I-WAS-BUILT.md](HOW-I-WAS-BUILT.md) | ELI5 build narrative -- prompts, decisions, lessons learned |
| [SESSION-PROMPTS.md](SESSION-PROMPTS.md) | Reusable prompts from build sessions |
| [SOLUTION_DOCUMENT.md](SOLUTION_DOCUMENT.md) | Comprehensive technical reference (all sections) |

## PDFs

Generated from Python scripts in `scripts/`. Output to `docs/pdf/`.

```bash
python scripts/generate-architecture-pdf.py      # -> docs/pdf/architecture.pdf
python scripts/generate-user-guide-pdf.py         # -> docs/pdf/user-guide.pdf
python scripts/generate-faq-pdf.py                # -> docs/pdf/faq.pdf
python scripts/generate-how-i-was-built-pdf.py    # -> docs/pdf/how-i-was-built.pdf
```

Requires: `pip install fpdf2`
