// Notes can hold formatted text (HTML), and anything that can write to Dataverse can write a note.
// Before a note is put on the page, everything that could run code or load something from
// elsewhere is taken out. What is left is the formatting a note needs: paragraphs, lists,
// tables, bold and italic, and web links.

/** Tags that are kept, without their attributes */
const KEPT = new Set([
  "a", "b", "blockquote", "br", "caption", "code", "div", "em", "h1", "h2", "h3", "h4", "h5", "h6",
  "hr", "i", "li", "ol", "p", "pre", "s", "small", "span", "strong", "sub", "sup", "table", "tbody",
  "td", "tfoot", "th", "thead", "tr", "u", "ul",
]);

/** Tags that are removed with everything inside them */
const REMOVED = new Set([
  "audio", "base", "button", "canvas", "embed", "form", "frame", "frameset", "head", "iframe", "img",
  "input", "link", "math", "meta", "noembed", "noframes", "noscript", "object", "option", "picture",
  "plaintext", "script", "select", "source", "style", "svg", "template", "textarea", "title", "video",
  "xmp",
]);

const SAFE_LINK = /^(https?:|mailto:)/i;

function clean(parent: Element): void {
  for (const node of Array.from(parent.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) continue;
    if (node.nodeType !== Node.ELEMENT_NODE) {
      node.remove();
      continue;
    }
    const element = node as Element;
    const tag = element.tagName.toLowerCase();
    if (REMOVED.has(tag)) {
      element.remove();
      continue;
    }
    if (!KEPT.has(tag)) {
      // A tag that isn't on either list is replaced by its words
      element.replaceWith(element.textContent ?? "");
      continue;
    }
    for (const attribute of Array.from(element.attributes)) {
      const isLinkAddress = tag === "a" && attribute.name === "href" && SAFE_LINK.test(attribute.value.trim());
      const isCellSpan = (tag === "td" || tag === "th") && (attribute.name === "colspan" || attribute.name === "rowspan");
      if (!isLinkAddress && !isCellSpan) element.removeAttribute(attribute.name);
    }
    if (tag === "a") {
      element.setAttribute("target", "_blank");
      element.setAttribute("rel", "noopener noreferrer");
    }
    clean(element);
  }
}

/** A note's text, safe to put on the page as HTML. */
export function safeNoteHtml(note: string | null | undefined): string {
  if (!note) return "";
  // Parsing into a separate document runs nothing and loads nothing
  const parsed = new DOMParser().parseFromString(note, "text/html");
  clean(parsed.body);
  return parsed.body.innerHTML;
}
