import { describe, expect, it } from "vitest";
import { findProblems, isCopied } from "./portal-build.ts";

const goodHtml = `<link rel="icon" href="/work/favicon.svg" /><script type="module" src="/work/assets/index-abc.js"></script>`;
const goodScript = {
  name: "index-abc.js",
  text: "redirectUri:window.location.origin+`/work/`,postLogoutRedirectUri:window.location.origin+`/work/`",
};

describe("findProblems", () => {
  it("passes a build made for /work", () => {
    expect(findProblems({ indexHtml: goodHtml, scripts: [goodScript] })).toEqual([]);
  });

  it("catches files that would be looked for at the top of the portal site", () => {
    const html = goodHtml.replace("/work/favicon.svg", "/favicon.svg");
    expect(findProblems({ indexHtml: html, scripts: [goodScript] })).toEqual([
      expect.stringContaining("/favicon.svg"),
    ]);
  });

  it("leaves links to other sites alone", () => {
    const html = `${goodHtml}<link href="https://fonts.example.com/a.css" /><link href="//cdn.example.com/b.css" />`;
    expect(findProblems({ indexHtml: html, scripts: [goodScript] })).toEqual([]);
  });

  it("catches a page with no app script in it", () => {
    expect(findProblems({ indexHtml: `<link rel="icon" href="/work/favicon.svg" />`, scripts: [goodScript] })).toEqual([
      expect.stringContaining("no app script"),
    ]);
  });

  it("catches sign-in that would send people back to the portal's front page", () => {
    const script = { name: "index-abc.js", text: "redirectUri:window.location.origin,postLogoutRedirectUri:window.location.origin" };
    expect(findProblems({ indexHtml: goodHtml, scripts: [script] })).toEqual([expect.stringContaining("sign-in")]);
  });

  it("accepts either way the build tool may write the sign-in address", () => {
    const script = {
      name: "index-abc.js",
      text: 'redirectUri:window.location.origin+"/work/",postLogoutRedirectUri:`${window.location.origin}/work/`',
    };
    expect(findProblems({ indexHtml: goodHtml, scripts: [script] })).toEqual([]);
  });

  it("catches a chat secret exchange creeping back into the browser", () => {
    const chat = { name: "chat-abc.js", text: "fetch('https://directline.botframework.com/v3/directline/tokens/generate')" };
    expect(findProblems({ indexHtml: goodHtml, scripts: [goodScript, chat] })).toEqual([
      expect.stringContaining("chat-abc.js"),
    ]);
  });
});

describe("isCopied", () => {
  it("copies the app", () => {
    expect(isCopied("index.html")).toBe(true);
    expect(isCopied("assets/index-abc.js")).toBe(true);
    expect(isCopied("images\\og_logo_white.png")).toBe(true);
  });

  it("leaves out what belongs to the old stand-alone site", () => {
    expect(isCopied("staticwebapp.config.json")).toBe(false);
    expect(isCopied("bartel")).toBe(false);
    expect(isCopied("bartel/index.html")).toBe(false);
    expect(isCopied("bartel\\photos\\one.jpg")).toBe(false);
  });
});
