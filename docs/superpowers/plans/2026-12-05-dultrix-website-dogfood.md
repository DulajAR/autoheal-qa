# AutoHeal-QA on the Dultrix Website Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Install AutoHeal-QA 1.0.0 into the Dultrix website like a customer would, cover the page with a self-healing Playwright suite, add a UI change drill that measures healing honestly, and write down every onboarding difficulty.

**Architecture:** The suite lives in the website's app folder (`E:\gitHubRepos\dultrix-website\dultrix-website`, called *the app folder* below) and runs against the static `out/` build served on localhost. A Playwright fixture wraps `createSelfHealingRuntime(page).locator.resolve()` and blocks every non-local request. The drill is a Node script with a small, unit-tested library: for each catalogued mutation it copies the app, applies the edits, builds, serves, runs the suite against it and compares the AutoHeal `summary.json` with the baseline.

**Tech Stack:** Next.js 16.2.9 static export, Playwright `^1.64.1` (Chromium only), AutoHeal-QA 1.0.0 from a local `.tgz`, `http-server`, Node `node:test`, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-05-dultrix-website-dogfood-design.md` (in the AutoHeal-QA repository). Read it before starting. Section numbers below refer to it.

## Global Constraints

- AI recovery is off everywhere. No `AI_*` variable is set anywhere, there are no API keys and no secrets, and no live AI call is made.
- Every `resolve()` call passes `enabled: true`. Fallback confidence values are between `0.85` and `1`.
- AutoHeal-QA is used only through `autoheal-qa`, `autoheal-qa/reporter` and the `autoheal` CLI. There are no imports from `autoheal-qa/dist/...`.
- No test sends email, opens WhatsApp or reaches any host other than the local server.
- Nothing in `E:\gitHubRepos\autoheal-qa` changes except the friction log (Task 9). AutoHeal-QA's `private: true` and `UNLICENSED` stay unchanged.
- Never commit `dultrix-website/.firebase/hosting.b3V0.cache`. It has an unrelated uncommitted change. Stage files by path, never with `git add -A` or `git add .`.
- Never use `git reset --hard`, `git clean -fd`, `git checkout .` or a force push. Push nothing and open no pull request until the owner says so.
- Report real counts from real runs only.
- Node ≥22. The local machine runs Node 24.21.0. CI uses Node 22.
- Before changing anything Next-specific, read `node_modules/next/dist/docs/`, as the website's `AGENTS.md` requires.
- Playwright `retries: 0` everywhere, so a flaky pass cannot hide a drill result.
- Drill results are always labelled "simulated UI changes".

## Review Focus

1. **A catalogue `find` text that occurs 0 or 2+ times** after the site's source changes. The drill must stop before building and name the mutation and file. The test is in Task 7.
2. **A leftover `.drill/` folder from an interrupted run.** The next run must start clean, not build a half-mutated copy. The test is in Task 7.
3. **A test the catalogue did not list that heals or changes status.** The verdict is "undeclared effect", never a silent pass. The test is in Task 7.
4. **A request to a host other than localhost** (wa.me, Google Fonts, analytics). It is aborted, and the WhatsApp test proves that nothing reached `wa.me`. The test is in Task 5.
5. **The drill's port already in use**, for example by a forgotten earlier server. The drill must fail with a clear message instead of testing whatever is listening there. The test is in Task 7.

---

### Task 1: Package AutoHeal-QA and set up Playwright in the website

**Files:**
- Create: `vendor/autoheal-qa-1.0.0.tgz`, `playwright.config.ts`, `tests/e2e/support/fixtures.ts`, `tests/e2e/page.spec.ts` (all in the app folder)
- Modify: `package.json`, `package-lock.json`, `.gitignore`, `tsconfig.json` (in the app folder)
- Create (untracked for now): `E:\gitHubRepos\autoheal-qa\docs\dogfood\2026-12-dultrix-website.md`, the friction log. Append to it in every task.

**Interfaces:**
- Produces: `test` and `expect` from `tests/e2e/support/fixtures.ts`. Every spec imports them instead of `@playwright/test`. Task 2 adds the `heal` fixture to this file.
- Produces: the Playwright project names `desktop` and `mobile`.
- Produces: the server ports. The suite uses `http://127.0.0.1:3100`. `BASE_URL` overrides it, and when `BASE_URL` is set, the config has no `webServer`.

- [ ] **Step 1: Create the website branch**

In `E:\gitHubRepos\dultrix-website`, run `git switch claude/kind-meitner-d4xw0e`, then `git switch -c test/autoheal-e2e`. The uncommitted `.firebase` cache change comes along: leave it unstaged. Expected: `git status -sb` shows the new branch and only that one modified file.

- [ ] **Step 2: Build the archive from tag `v1.0.0`**

In the scratchpad, export the tag with `git -C E:/gitHubRepos/autoheal-qa archive v1.0.0` into a new empty folder, then run `npm ci` and `npm pack` there. `npm pack` builds `dist/` through `prepack`. Copy `autoheal-qa-1.0.0.tgz` to the app folder's `vendor/`. Record the `integrity` value that `npm pack --json` printed, and the archive's size, in the friction log. Expected: the archive exists and `tar -tzf` lists `package/dist/src/index.js`.

- [ ] **Step 3: Install dependencies**

In the app folder: `npm install -D @playwright/test@^1.64.1 http-server@^14.1.1 ./vendor/autoheal-qa-1.0.0.tgz`, then `npx playwright install chromium`. Expected: `package.json` has `"autoheal-qa": "file:vendor/autoheal-qa-1.0.0.tgz"`. Log every warning and surprise in the friction log, including the peer dependency handling.

- [ ] **Step 4: Try `autoheal init` as a new customer would**

Run `npx --no-install autoheal init` in the app folder. Copy its full output into the friction log. Note what it does with a TypeScript project that has no Playwright config. Then delete only the files it created, by name (expected: `playwright.config.cjs` and `tests/autoheal.example.spec.cjs`), because the project uses a TypeScript config (spec decision 12).

- [ ] **Step 5: Write the failing smoke test**

`tests/e2e/page.spec.ts`, test title `page has the title and every section`:

```ts
import { test, expect } from "./support/fixtures";

test("page has the title and every section", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Dultrix Technologies/);
  for (const id of ["top", "services", "industries", "process", "work", "about", "faq", "contact"]) {
    await expect(page.locator(`section#${id}`)).toHaveCount(1);
  }
});
```

For now, `fixtures.ts` only re-exports `test` and `expect` from `@playwright/test`.

- [ ] **Step 6: Run it to make sure it fails**

Run: `npx playwright test`. Expected: it fails because there is no config, so no base URL or server.

- [ ] **Step 7: Write `playwright.config.ts`**

- `testDir: "tests/e2e"`, `retries: 0`, `fullyParallel: true`.
- Reporters: `["list"]`, `["html", { outputFolder: "reports/html", open: "never" }]`, `["autoheal-qa/reporter"]`.
- `use`: `baseURL: process.env.BASE_URL ?? "http://127.0.0.1:3100"`, `reducedMotion: "reduce"`, `trace: "retain-on-failure"`.
- Projects:
  - `desktop`: `devices["Desktop Chrome"]`.
  - `mobile`: `devices["Pixel 7"]`, which is Chromium.
- `webServer`, only when `BASE_URL` is unset:
  - command `npm run build && npx http-server out -p 3100 -a 127.0.0.1 -s`
  - `url: "http://127.0.0.1:3100"`, `reuseExistingServer: false`, `timeout: 180_000`.

Add `/reports/`, `/test-results/`, `/playwright-report/` and `/.drill/` to `.gitignore`. Add `".drill"` to `tsconfig.json` `exclude`.

- [ ] **Step 8: Run it to make sure it passes**

Run: `npx playwright test`. Expected: `2 passed` (desktop and mobile). `reports/autoheal/summary.json` exists with `healing.totalEvents` 0.

- [ ] **Step 9: Check that `doctor` passes**

Run: `npx --no-install autoheal doctor`. Expected: five PASS lines. If the `.ts` config is not recognised, log it in the friction log; do not work around it.

- [ ] **Step 10: Commit**

Commit the files listed above with message `test: add Playwright with AutoHeal-QA 1.0.0`. Leave the friction log uncommitted: it belongs to the AutoHeal-QA repository.

---

### Task 2: The `heal` fixture and request blocking

**Files:**
- Modify: `tests/e2e/support/fixtures.ts`
- Test: `tests/e2e/fixtures.spec.ts`

**Interfaces:**
- Consumes: `createSelfHealingRuntime`, `LocatorStrategy` from `autoheal-qa`.
- Produces:
  - `heal(primary: string, fallbacks: LocatorStrategy[]): Promise<Locator>` as a test fixture. It calls `locator.resolve(primary, fallbacks, { enabled: true, timeoutMs: 2000 })` on a runtime created once per test with `createSelfHealingRuntime(page)`.
  - `blockedRequests: string[]` as a test fixture. It lists every URL the page tried to load from a host other than the base URL's host, in order.
  - An automatic fixture that routes `**/*` and aborts any request whose host is not the base URL's host. It appends each aborted URL to `blockedRequests`.

- [ ] **Step 1: Write the failing tests**

In `tests/e2e/fixtures.spec.ts`:

- `heal returns the primary selector when it matches`: `await heal("section#contact", [])` resolves, and `expect(await (await heal("section#contact", [])).getAttribute("id")).toBe("contact")`.
- `heal falls back when the primary selector is missing`: `await heal("#does-not-exist", [{ name: "role", selector: 'role=heading[name="Get a free quote"]', confidence: 0.95 }])` resolves to an element with text `Get a free quote`.
- `requests to other hosts are blocked`: `await page.evaluate(() => fetch("https://example.com/").catch(() => null))`, then `expect(blockedRequests).toContain("https://example.com/")`.

- [ ] **Step 2: Run them to make sure they fail**

Run: `npx playwright test tests/e2e/fixtures.spec.ts`. Expected: they fail because the `heal` and `blockedRequests` fixtures are not defined.

- [ ] **Step 3: Implement the fixtures in `fixtures.ts`**

Use `test.extend<{ heal: …; blockedRequests: string[] }>`. Request blocking is an `{ auto: true }` fixture that `blockedRequests` depends on.

- [ ] **Step 4: Run them to make sure they pass**

Run: `npx playwright test`. Expected: 8 passed. Exactly 2 healing events in `summary.json`, both from the fallback test (one per project).

- [ ] **Step 5: Commit**

Commit with message `test: add self-healing fixture and block external requests`.

---

### Task 3: Header navigation and mobile menu

**Files:**
- Test: `tests/e2e/navigation.spec.ts`

**Interfaces:**
- Consumes: `test`, `expect`, `heal` from Task 2.

Selectors (primary first, then fallbacks with confidence):

| Element | Primary | Fallbacks |
| --- | --- | --- |
| Nav link *L* (label, href) | `.d2-menu a[href="<href>"]` | `role=navigation[name="Primary"] >> role=link[name="<label>"]` 0.95 · `nav a[href="<href>"]` 0.9 |
| Burger button | `.d2-burger` | `role=button[name="Open menu"]` 0.95 · `button[aria-controls="d2-menu"]` 0.9 |
| Menu | `#d2-menu` | `role=navigation[name="Primary"] >> .d2-menu` 0.9 |
| Quote link in menu | `#d2-menu a.d2-btn-green` | `role=navigation[name="Primary"] >> role=link[name="Get a free quote"]` 0.95 |

Links are `Services #services`, `Industries #industries`, `Our work #work`, `About #about` and `FAQ #faq`. `Home #top` is left out because it is at the top already.

- [ ] **Step 1: Write the tests**

- `header links reach their sections`: desktop only, so begin with `test.skip(test.info().project.name !== "desktop")`. For each link, `heal` it, click it, then `await expect(page.locator("section#<id>")).toBeInViewport()`.
- `mobile menu opens and closes`: mobile only. Click the burger. The burger then has `aria-expanded="true"` and the `Services` link is visible. Click the burger again (now named "Close menu"). `aria-expanded` is `"false"`.
- `mobile menu quote link goes to contact`: mobile only. Open the menu and click the quote link. `section#contact` is in the viewport and the burger has `aria-expanded="false"`.

- [ ] **Step 2: Run them and make sure they pass with no healing**

Run: `npx playwright test tests/e2e/navigation.spec.ts`. Expected: 3 passed and 3 skipped. `summary.json` has `healing.totalEvents` 0. A failure here means a selector or an assumption about the page is wrong: fix the test, not the site.

- [ ] **Step 3: Check that the assertions really check behaviour**

Temporarily change the burger's expected `aria-expanded` to `"false"` after the first click, and run the test. Expected: it fails. Undo the change.

- [ ] **Step 4: Commit**

Commit with message `test: cover header navigation and mobile menu`.

---

### Task 4: FAQ accordion

**Files:**
- Test: `tests/e2e/faq.spec.ts`

**Interfaces:**
- Consumes: `test`, `expect`, `heal` from Task 2.

| Element | Primary | Fallbacks |
| --- | --- | --- |
| Question *n* (0-based) | `.d2-faq-item:nth-child(<n+1>) h3 button` | `role=button[name="<question>"]` 0.95 · `button[aria-controls="faq-<n>"]` 0.9 |
| Answer panel *n* | `#faq-<n>` | `[role="region"][id="faq-<n>"]` 0.9 |

The questions are `How much does a website or app cost?` (n = 0) and `How long does a project take?` (n = 1).

- [ ] **Step 1: Write the tests**

- `a question opens its answer`: click question 0. Its `aria-expanded` is `"true"` and panel 0 has `aria-hidden="false"`.
- `opening another question closes the first`: click question 0, then question 1. Question 1 is expanded and question 0 has `aria-expanded="false"`.

Read the FAQ's initial state from `Faq.tsx` (`useState` initial value) before writing the first assertion. If question 0 starts open, the first test must click question 1 instead. Record which in a comment.

- [ ] **Step 2: Run them and make sure they pass with no healing**

Run: `npx playwright test tests/e2e/faq.spec.ts`. Expected: 4 passed. `healing.totalEvents` is 0.

- [ ] **Step 3: Commit**

Commit with message `test: cover the FAQ accordion`.

---

### Task 5: Contact form and contact details

**Files:**
- Test: `tests/e2e/contact-form.spec.ts`, `tests/e2e/contact-details.spec.ts`
- Modify (only if Step 1 requires it): `tests/e2e/support/fixtures.ts`

**Interfaces:**
- Consumes: `test`, `expect`, `heal`, `blockedRequests` from Task 2.
- Produces: `openedUrls: string[]` as a fixture, in `fixtures.ts`. It lists every URL passed to `window.open` and every `mailto:` the page tried to open.

| Element | Primary | Fallbacks |
| --- | --- | --- |
| Name | `#cf-name` | `role=textbox[name="Your name"]` 0.95 · `form input[name="name"]` 0.9 |
| Email | `#cf-email` | `role=textbox[name="Email"]` 0.95 · `form input[name="email"]` 0.9 |
| Message | `#cf-message` | `role=textbox[name="A few lines about it"]` 0.95 · `form textarea[name="message"]` 0.9 |
| Chip *T* | `.d2-form .chip input[value="<T>"]` | `role=radio[name="<T>"]` 0.95 |

The chip radios have `opacity: 0` and cover their label (`inset: 0`). Playwright treats that as visible, so `resolve()` and `check()` work on them.
| Send by email | `.d2-form .d2-btn-primary` | `role=button[name="Send by email"]` 0.95 · `button[value="email"]` 0.9 |
| Send on WhatsApp | `.d2-form .d2-btn-wa` | `role=button[name="Send on WhatsApp"]` 0.95 · `button[value="whatsapp"]` 0.9 |

The expected contact details come from `src/config/site.ts`: email `dultrix.dev@gmail.com`, tel `+94740714534`, WhatsApp `https://wa.me/94740714534`. Import `site` from `../../src/config/site` so the expected values follow the source. A drill change to `site.ts` is applied to a *copy*, so the tests still expect the original values.

- [ ] **Step 1: Find how to capture `mailto:` without leaving the page**

The form opens WhatsApp with `window.open(url)` and email with `window.location.href = "mailto:…"`.

- `window.open`: an init script (`page.addInitScript`) replaces it with a function that records the URL and returns `null`.
- `mailto:`: write a throwaway spec that submits the email form in Chromium. Check, in this order, whether `page.on("request")`, `page.on("framenavigated")` or a CDP `Page.frameRequestedNavigation` event reports the `mailto:` URL. Use the first that works, and record the result in the friction log.
- If none works, the email test checks only the status text `Your email app should now be open with the message ready to send.` and that the page URL did not change. Say this in the friction log as a coverage gap.

Delete the throwaway spec.

- [ ] **Step 2: Write the tests**

`contact-form.spec.ts`. Every test first scrolls to `#contact`.

- `required fields block sending`: click "Send by email" with empty fields. `openedUrls` is empty and the Name field fails `checkValidity()`.
- `project type chips select one at a time`: `Website` starts checked. Check `Web app`. `Web app` is checked and `Website` is not.
- `send by email builds the mailto link`: fill name `Test Visitor`, email `visitor@example.test`, message `Testing the form`, pick `Mobile app`, click "Send by email". Then, depending on Step 1, either:
  - the captured URL starts with `mailto:dultrix.dev@gmail.com?subject=` and its decoded subject is `New project: Mobile app from Test Visitor`; or
  - the status text fallback from Step 1 holds.
- `send on WhatsApp builds the wa.me link`: same inputs, click "Send on WhatsApp". `openedUrls[0]` starts with `${site.whatsapp}?text=` and its decoded text contains `I'm Test Visitor (visitor@example.test)` and `Project type: Mobile app`. The status reads `WhatsApp should now be open with your message ready to send.` `blockedRequests` contains no `wa.me` URL (Review Focus 4).

`contact-details.spec.ts`:

- `phone, email and WhatsApp links use site details`: inside `section#contact`, there is a link with `href="tel:${site.phone.tel}"`, a link with `href="mailto:${site.contactEmail}"` and a link with `href="${site.whatsapp}"`. Use plain `page.locator` here, not `heal`: these are content checks, not interactions.

- [ ] **Step 3: Run the whole suite and check the baseline**

Run: `npx playwright test`. Expected: 0 failed. Record the real passed and skipped counts. `healing.totalEvents` equals the 2 events from the fixture test in Task 2 and nothing else. If there are more, a primary selector is wrong: fix it.

- [ ] **Step 4: Commit**

Commit with message `test: cover the contact form and contact details`.

---

### Task 6: CI workflow and README

**Files:**
- Create: `.github/workflows/e2e.yml` (at the repository root, `E:\gitHubRepos\dultrix-website`)
- Modify: `dultrix-website/README.md`

- [ ] **Step 1: Write the workflow**

- Name `Website E2E`.
- Triggers:
  - `pull_request`
  - `push` to `main` and `claude/kind-meitner-d4xw0e`
  - `workflow_dispatch`
- `permissions: contents: read`, `defaults.run.working-directory: dultrix-website`.

Job `e2e` (name `Playwright with AutoHeal-QA`):
- ubuntu-latest, `timeout-minutes: 30`.
- Steps:
  - checkout.
  - `actions/setup-node` with Node 22, npm cache, `cache-dependency-path: dultrix-website/package-lock.json`.
  - `npm ci`.
  - `npx playwright install --with-deps chromium` with `timeout-minutes: 12`.
  - `npm run test:e2e`.
  - A step that reads `reports/autoheal/summary.json` and prints `::warning::` with the healing event count when it is greater than the fixture test's 2. That means a selector went stale. It warns but does not fail.
  - Upload `dultrix-website/reports/` as artifact `e2e-reports` with `if: always()`.

Job `drill` (name `UI change drill`):
- `if: github.event_name == 'workflow_dispatch'`, same setup.
- Runs `npm run test:e2e:drill` and uploads `dultrix-website/reports/drill/` as `drill-report` with `if: always()`.

There are no secrets and no `AI_*` variables. Add a comment stating that.

Add the npm scripts:
- `"test:e2e": "playwright test"`
- `"test:e2e:drill": "node tests/drill/run-drill.mjs"`
- `"test:drill:unit": "node --test tests/drill/"`

- [ ] **Step 2: Check the workflow**

No YAML parser is installed locally, and this work downloads no extra tools. Check the indentation and every `working-directory` and artifact path by eye. Say in the pull request that the first CI run is the real check.

- [ ] **Step 3: Rewrite the README**

Replace the create-next-app text with:
- what the site is;
- `npm run dev`, `npm run build`;
- `npm run test:e2e`, `npm run test:e2e:drill`;
- where the reports are written;
- that AI recovery is off and the tests reach no external service.

- [ ] **Step 4: Commit**

Commit with message `ci: run the AutoHeal-QA suite on pull requests`.

---

### Task 7: Drill library (unit-tested)

**Files:**
- Create: `tests/drill/drill-lib.mjs`
- Test: `tests/drill/drill-lib.test.mjs`

**Interfaces** (all exported from `drill-lib.mjs`):

- `validateCatalogue(catalogue: unknown, knownTests: string[]): Mutation[]`. It throws an `Error` that names the entry and the field at fault. It checks that:
  - each `id` is unique;
  - `edits` is not empty;
  - `expected` is `"heal"` or `"fail"`;
  - `trap` is only set on `fail` entries;
  - `selector` is set on every `heal` entry;
  - every `tests` key is in `knownTests`;
  - there are at least 6 `heal` and 3 `fail` entries, and at least one `trap`.
- `applyEdits(rootDir: string, mutation: Mutation): void`. It throws `Mutation <id>: "<find>" occurs <n> times in <file>` unless the count is exactly 1. It checks every edit before writing any file, so a failed mutation leaves no file half-changed.
- `prepareWorkdir(appDir: string, workDir: string): void`. It removes `workDir` if it exists, then copies `appDir` into it, leaving out `node_modules`, `.next`, `out`, `.drill`, `reports`, `test-results` and `vendor`.
- `testKey(record: { title: string; project: string }): string`. It returns `` `${record.project} > ${lastTitleSegment}` ``, where the last segment is `record.title` split on `" > "`.
- `indexResults(summary): Map<string, { status: string; healedSelectors: string[] }>`. It is keyed by `testKey`. `healedSelectors` holds the `primarySelector` of each healing event.
- `verdictFor(mutation, baseline, mutated): { verdict: Verdict; notes: string[] }`. `Verdict` is one of `"healed" | "not healed" | "mutation missed" | "caught" | "caught after wrong heal" | "trap not triggered" | "FALSE PASS" | "undeclared effect"`.
- `isDrillFailure(verdict: Verdict): boolean`. It is true for `FALSE PASS`, `mutation missed`, `trap not triggered` and `undeclared effect`.
- `assertPortFree(port: number): Promise<void>`. It rejects with `Port <port> is already in use; stop whatever is listening there and run the drill again` when the port is in use.
- Types:
  - `Mutation = { id, description, edits: {file, find, replace}[], expected, trap?, tests: string[], selector? }`.
  - The keys in `tests` are `"<project> > <test title>"`, for example `"mobile > mobile menu opens and closes"`.

**Verdict precedence** (an algorithm the tests alone do not fix):

```text
1. For a fail entry: if every listed test passed           -> FALSE PASS
2. If any unlisted test differs from the baseline          -> undeclared effect
   (status changed, or healedSelectors is no longer empty)
3. heal: any listed test failed                            -> not healed
         no listed test healed `selector`                  -> mutation missed
         otherwise                                         -> healed
4. fail + trap: a listed test failed with healedSelectors
                not empty                                  -> caught after wrong heal
                otherwise                                  -> trap not triggered
5. fail: otherwise                                         -> caught
```

The baseline here is the run *without* the fixture test's own expected heals. `indexResults` callers drop `tests/e2e/fixtures.spec.ts` records from both maps before comparing: skip any record whose title has the segment `fixtures.spec.ts`.

- [ ] **Step 1: Write the failing tests**

`node:test` with `assert/strict`. Build summaries in memory with a helper `summaryOf(records)`. One test per verdict row:
- healed;
- not healed;
- mutation missed;
- caught;
- caught after wrong heal;
- trap not triggered;
- FALSE PASS, including that a fail entry where every listed test passed returns FALSE PASS even when an unlisted test also changed;
- undeclared effect, both when an unlisted test changed status and when it healed while still passing.

Plus these tests:
- `applyEdits` with a missing `find` throws the message above, and with a duplicated `find` throws `occurs 2 times`. In both cases no file in the temporary directory changed, checked by comparing the contents before and after. This is Review Focus 1.
- `prepareWorkdir` removes a stale file left in `workDir` and leaves out `node_modules`. This is Review Focus 2.
- `validateCatalogue` rejects an unknown test key, a `heal` entry without `selector`, and `trap` on a `heal` entry.
- `assertPortFree` rejects while a `net.createServer()` listens on a free port, and resolves after it closes. This is Review Focus 5.
- `testKey` on `{ project: "mobile", title: " > mobile > faq.spec.ts > a question opens its answer" }` returns `"mobile > a question opens its answer"`.

- [ ] **Step 2: Run them to make sure they fail**

Run: `npm run test:drill:unit`. Expected: they fail because `drill-lib.mjs` does not exist.

- [ ] **Step 3: Implement `drill-lib.mjs`**

Use Node built-ins only (`fs`, `path`, `net`).

- [ ] **Step 4: Run them to make sure they pass**

Run: `npm run test:drill:unit`. Expected: every test passes. Record the count.

- [ ] **Step 5: Commit**

Commit with message `test: add the UI change drill library`.

---

### Task 8: Drill runner, catalogue and report

**Files:**
- Create: `tests/drill/run-drill.mjs`, `tests/drill/mutations.json`, `tests/drill/report.mjs`
- Test: `tests/drill/report.test.mjs`

**Interfaces:**
- Consumes: everything from Task 7.
- Produces:
  - `renderReport(results: { mutation: Mutation; verdict: Verdict; notes: string[] }[], meta: { autohealVersion: string; date: string; baselinePassed: number; baselineFailed: number }): { json: object; markdown: string }` in `report.mjs`.
  - The files `reports/drill/drill-report.json` and `reports/drill/drill-report.md`.

- [ ] **Step 1: Write the failing report tests**

In `report.test.mjs`:
- the Markdown's first line after the title contains `simulated UI changes`;
- FALSE PASS rows are listed before every other row;
- the totals line reads `Healed <h> of <H> heal changes. Caught <c> of <C> fail changes.`, where "caught" includes "caught after wrong heal";
- the JSON has `autohealVersion: "1.0.0"`.

- [ ] **Step 2: Run them to make sure they fail, then implement `renderReport`, then run them to make sure they pass**

Run: `npm run test:drill:unit`. Expected: they fail, and then pass after the implementation.

- [ ] **Step 3: Write `run-drill.mjs`**

1. `assertPortFree(3101)`.
2. List the known tests with `npx playwright test --list --reporter=json`, turned into `testKey` strings.
3. `validateCatalogue`.
4. Run the baseline: `npx playwright test`, with the normal `webServer`. Copy `reports/autoheal/summary.json` to `reports/drill/baseline/summary.json`. Stop with exit code 1 if any test failed or any test outside `fixtures.spec.ts` healed.
5. For each mutation:
   - `prepareWorkdir(appDir, ".drill/work")`;
   - `applyEdits`;
   - `npm run build` in the copy;
   - start `http-server <copy>/out -p 3101 -a 127.0.0.1 -s` and wait until it answers;
   - run `npx playwright test` in the app folder with `BASE_URL=http://127.0.0.1:3101`;
   - copy the summary to `reports/drill/<id>/summary.json`;
   - stop the server, also when anything fails, using `try/finally`;
   - compute `verdictFor`.
6. `renderReport`, write both files, print the Markdown, and exit with 1 if any `isDrillFailure`.

**The copy's dependencies.** First try a build inside `.drill/work` with no `node_modules` there, so Node resolves up to the app's `node_modules`. If Next refuses (turbopack root or module resolution errors), create a directory junction `.drill/work/node_modules` pointing to the app's `node_modules`. Record which one worked in the friction log. Do not run `npm ci` in the copy unless both fail; if you have to, say so in the friction log, because it makes the drill much slower.

Child processes run with `shell: true` only on Windows for `npx`/`npm`, and with an environment that has no `AI_*` keys: delete them from a copy of `process.env`.

- [ ] **Step 4: Write `mutations.json`**

Follow spec section 3. Start from these entries, checking each `find` against the current source:

- **heal**
  - `cf-name` → `contact-name` in `ContactForm.tsx`, both `htmlFor` and `id`; `selector: "#cf-name"`.
  - `cf-message` → `contact-message`, the same way.
  - `d2-burger` → `d2-menu-toggle` in `Header.tsx` and every `.d2-burger` rule in `theme.css`. Expect each rule's `find` to be its own edit.
  - `d2-faq-item` → `d2-faq-entry` in `Faq.tsx` and `theme.css`.
  - `d2-btn-primary` → `d2-btn-submit` on the email button. This touches `page.tsx` props and the `theme.css` rule, if one exists.
  - `id="d2-menu"` → `id="site-menu"` with `aria-controls` in `Header.tsx` and any `#d2-menu` CSS.
- **fail**
  - remove the "Send on WhatsApp" button from `ContactForm.tsx`;
  - change `contactEmail` in `site.ts` to `hello@dultrix.example`;
  - remove the FAQ button's `onClick`.
- **trap**: at least one entry, built per spec section 3.

Fill in `tests` by reasoning first. Then run the drill and correct the catalogue where it reports "undeclared effect" or "mutation missed". Correct only the catalogue: never weaken an assertion or a fallback to change a verdict.

- [ ] **Step 5: Run the drill**

Run: `npm run test:e2e:drill`. Expected: exit code 0, no FALSE PASS, mutation missed, trap not triggered or undeclared effect. Copy the real totals line and the per-mutation table into the friction log. If a `heal` change is "not healed", that is a finding about AutoHeal-QA: keep it and log it, do not hide it.

- [ ] **Step 6: Commit**

Commit `tests/drill/` and the `.gitignore` changes if any. Do not commit `reports/` or `.drill/`. Message: `test: add the UI change drill`.

---

### Task 9: Friction log and hand-off

**Files:**
- Commit: `E:\gitHubRepos\autoheal-qa\docs\dogfood\2026-12-dultrix-website.md`

- [ ] **Step 1: Finish the friction log**

Follow spec section 4. Every item has:
- what was attempted;
- what happened;
- the time it cost;
- severity (`blocker`, `annoying` or `minor`);
- a suggested fix.

Check that it covers:
- installing from `.tgz`;
- `autoheal init` on a TypeScript project;
- `doctor` with `playwright.config.ts`;
- having to wrap each locator in `resolve()`;
- self-healing being off by default;
- capturing `mailto:`;
- what was easy or hard to read in `summary.json` for the drill (for example, `title` including the project and file);
- the drill's dependency approach.

It ends with:
- the archive integrity value;
- the real suite counts;
- the drill totals line, labelled as simulated UI changes;
- the top 5 items for the onboarding project.

- [ ] **Step 2: Run everything once more from a clean state**

In the app folder, run `npm run lint`, `npm run build`, `npm run test:e2e`, `npm run test:drill:unit` and `npm run test:e2e:drill`. Expected: all pass. Record the real counts.

- [ ] **Step 3: Commit the friction log in AutoHeal-QA**

In `E:\gitHubRepos\autoheal-qa`, create branch `docs/dultrix-dogfood-friction-log` from `develop`, then stage only that file. Commit with message `docs: friction log from the Dultrix website trial`.

- [ ] **Step 4: Report to the owner and ask before pushing**

The report contains:
- both branches with their commits;
- the real counts;
- the drill totals;
- the top friction items.

Then ask whether to push `test/autoheal-e2e`, open its pull request to `claude/kind-meitner-d4xw0e`, and push the AutoHeal-QA docs branch with a pull request to `develop`.
