import { describe, expect, it } from "vitest";
import { safeNoteHtml } from "./safeNoteHtml";

describe("safeNoteHtml", () => {
  it("leaves plain text alone", () => {
    expect(safeNoteHtml("Call back on Friday")).toBe("Call back on Friday");
  });

  it("keeps ordinary formatting", () => {
    const note = "<p>One</p><ul><li><b>Two</b></li></ul>";
    expect(safeNoteHtml(note)).toBe(note);
  });

  it("keeps a table and its spans", () => {
    const note = '<table><tbody><tr><td colspan="2">Total</td></tr></tbody></table>';
    expect(safeNoteHtml(note)).toBe(note);
  });

  it("removes a script and what is in it", () => {
    expect(safeNoteHtml("Hi<script>alert(1)</script>")).toBe("Hi");
  });

  it("removes images, so nothing is loaded from elsewhere", () => {
    expect(safeNoteHtml('<p>Hi</p><img src="https://example.com/x.png" onerror="alert(1)">')).toBe("<p>Hi</p>");
  });

  it("removes code that runs on a click or a hover", () => {
    expect(safeNoteHtml('<p onclick="alert(1)" onmouseover="alert(2)">Hi</p>')).toBe("<p>Hi</p>");
  });

  it("removes styles and class names", () => {
    expect(safeNoteHtml('<div class="ck-content" style="position:fixed"><p>Hi</p></div>')).toBe("<div><p>Hi</p></div>");
  });

  it("keeps a web link and opens it in a new tab", () => {
    expect(safeNoteHtml('<a href="https://example.com" style="color:red">site</a>')).toBe(
      '<a href="https://example.com" target="_blank" rel="noopener noreferrer">site</a>'
    );
  });

  it("takes the address off a link that would run code", () => {
    expect(safeNoteHtml('<a href="javascript:alert(1)">click</a>')).not.toContain("javascript");
    expect(safeNoteHtml('<a href=" JaVaScRiPt:alert(1)">click</a>')).not.toMatch(/javascript/i);
  });

  it("turns a tag it doesn't know into its words", () => {
    expect(safeNoteHtml("<marquee>Hello <b>there</b></marquee>")).toBe("Hello there");
  });

  it("removes frames, forms and embedded pages", () => {
    const note = '<iframe src="https://example.com"></iframe><form action="https://example.com"><input name="a"></form><p>Hi</p>';
    expect(safeNoteHtml(note)).toBe("<p>Hi</p>");
  });

  it("gives nothing for a note with no text", () => {
    expect(safeNoteHtml(undefined)).toBe("");
    expect(safeNoteHtml(null)).toBe("");
  });
});
