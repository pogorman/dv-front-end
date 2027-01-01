// Puts a fresh build of My Work into the portal site, which is where it is served from (/work).
//
//   npm run deploy:portal             test, build, check, and copy into the portal repo
//   npm run deploy:portal -- --push   the same, then commit and push the portal repo, which publishes it
//
// The portal repo is expected next to this one. Set PORTAL_REPO to point somewhere else.

import { execFileSync, execSync } from "node:child_process";
import { cpSync, existsSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { findProblems, isCopied } from "./portal-build.ts";

const appRoot = resolve(import.meta.dirname, "..");
const buildDir = join(appRoot, "build");
const portalRoot = resolve(appRoot, process.env.PORTAL_REPO ?? "../og-portal");
const target = join(portalRoot, "public", "work");
const shouldPush = process.argv.includes("--push");

const say = (message: string) => console.log(`\n> ${message}`);

function stop(message: string): never {
  console.error(`\nStopped: ${message}`);
  process.exit(1);
}

const git = (cwd: string, ...args: string[]): string => execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8" }).trim();

// 1. The portal repo has to be there before anything is built
if (!existsSync(join(portalRoot, ".git")) || !existsSync(join(portalRoot, "public", "staticwebapp.config.json"))) {
  stop(`${portalRoot} doesn't look like the portal repo. Set PORTAL_REPO to where it is.`);
}
if (shouldPush && git(portalRoot, "branch", "--show-current") !== "main") {
  stop("The portal repo isn't on its main branch, which is the one that publishes.");
}

// 2. Test and build
say("Running the tests");
execSync("npm test", { cwd: appRoot, stdio: "inherit" });
say("Building");
execSync("npm run build", { cwd: appRoot, stdio: "inherit" });

// 3. Check the build is fit for /work before the portal is touched
const assetsDir = join(buildDir, "assets");
const problems = findProblems({
  indexHtml: readFileSync(join(buildDir, "index.html"), "utf8"),
  scripts: readdirSync(assetsDir)
    .filter((name) => name.endsWith(".js"))
    .map((name) => ({ name, text: readFileSync(join(assetsDir, name), "utf8") })),
});
if (problems.length > 0) {
  stop(`the build isn't fit for /work, so the portal was left alone.\n${problems.map((problem) => `  - ${problem}`).join("\n")}`);
}

// 4. Replace the portal's copy. It only ever holds build output, and the portal's git history keeps the old one.
say(`Copying the build into ${target}`);
rmSync(target, { recursive: true, force: true });
cpSync(buildDir, target, { recursive: true, filter: (source) => isCopied(relative(buildDir, source)) });

const changed = git(portalRoot, "status", "--short", "--", "public/work");
if (changed === "") {
  say("The portal already has this build. Nothing to publish.");
  process.exit(0);
}
console.log(`${changed.split("\n").length} files changed in the portal repo.`);

// 5. Publish, or say how
const appVersion = `${git(appRoot, "rev-parse", "--short", "HEAD")}${git(appRoot, "status", "--short") === "" ? "" : " plus uncommitted changes"}`;
const message = `Update My Work build (dv-front-end ${appVersion})`;

if (!shouldPush) {
  say("Copied, not published. To publish, commit and push the portal repo:");
  console.log(`  git -C "${portalRoot}" add public/work`);
  console.log(`  git -C "${portalRoot}" commit -m "${message}"`);
  console.log(`  git -C "${portalRoot}" push`);
  process.exit(0);
}

say("Committing and pushing the portal repo");
git(portalRoot, "add", "--", "public/work");
git(portalRoot, "commit", "-m", message);
git(portalRoot, "push");
say("Pushed. The portal publishes itself from here; give it a couple of minutes.");
