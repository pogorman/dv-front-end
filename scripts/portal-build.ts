// What a My Work build has to look like before it goes into the portal site.
// The portal serves this app from /work, and each check here guards something that has broken /work before.

/** Left out of the copy: these belong to the old stand-alone site and would clash with the portal's own. */
const LEFT_OUT = ["staticwebapp.config.json", "bartel"];

/** Whether a file in the build (path relative to the build folder) is copied into the portal. */
export function isCopied(relativePath: string): boolean {
  const [top] = relativePath.split(/[\\/]/);
  return !LEFT_OUT.includes(top);
}

export interface BuildFiles {
  indexHtml: string;
  scripts: { name: string; text: string }[];
}

// Sign-in has to come back to /work/, not to the portal's front page
const SIGN_IN_ADDRESS = /window\.location\.origin\s*\+\s*["'`]\/work\/["'`]|\$\{window\.location\.origin\}\/work\//g;
// The chat must get its conversation token from the agent, never by trading a secret in the browser
const SECRET_EXCHANGE = "directline/tokens/generate";

/** Everything wrong with a build, in plain words. Empty when it is safe to copy. */
export function findProblems({ indexHtml, scripts }: BuildFiles): string[] {
  const problems: string[] = [];

  const links = [...indexHtml.matchAll(/(?:src|href)="([^"]+)"/g)].map((match) => match[1]);
  const outsideWork = links.filter((link) => link.startsWith("/") && !link.startsWith("//") && !link.startsWith("/work/"));
  outsideWork.forEach((link) => {
    problems.push(`index.html asks for ${link}, which is outside /work. Check "base" in vite.config.ts.`);
  });
  if (!links.some((link) => link.startsWith("/work/assets/") && link.endsWith(".js"))) {
    problems.push("index.html has no app script under /work/assets/.");
  }

  const signInAddresses = scripts.reduce((count, script) => count + (script.text.match(SIGN_IN_ADDRESS)?.length ?? 0), 0);
  if (signInAddresses < 2) {
    problems.push(
      `The sign-in and sign-out addresses should both end in /work/ (found ${signInAddresses} of 2). Check redirectUri in src/auth/msalConfig.ts.`
    );
  }

  scripts
    .filter((script) => script.text.includes(SECRET_EXCHANGE))
    .forEach((script) => {
      problems.push(`${script.name} trades a chat secret in the browser. The chat must use the agent's token endpoint.`);
    });

  return problems;
}
