# AutoHeal-QA on the Dultrix website: design

Date: 2026-12-05
Status: approved by the owner on 2026-12-05

## Intent

AutoHeal-QA is being built for Dultrix Technologies, the owner's software startup. It should make testing Dultrix's software easy, stay easy when the team grows to hundreds or thousands of people, and later be sold to other software companies as a self-hosted product.

So far AutoHeal-QA has only been tested against its own demo pages and SauceDemo. This project is the first time it is installed into a real Dultrix project, the way a customer would install it. It has three purposes:

1. **Protect the Dultrix website.** Catch broken navigation, contact form or FAQ before a deploy.
2. **Find onboarding friction.** Every difficulty met while installing and using AutoHeal-QA in a project it was not built in is written down. That list becomes the input for the later onboarding project.
3. **Produce honest healing evidence.** A repeatable "UI change drill" shows how many simulated UI changes AutoHeal-QA heals, and that it still fails on real regressions.

## Context

The Dultrix website is the only software Dultrix has today.

- Repository: `E:\gitHubRepos\dultrix-website`, GitHub `DulajAR/dultrix-website` (public). The Next.js app lives in the subfolder `dultrix-website/`, not at the repository root.
- Next.js 16.2.9 with `output: "export"` and `trailingSlash: true`, React 19, Tailwind 4. `npm run build` writes a static site to `out/`, which Firebase Hosting serves at `https://dultrix-technologies.web.app`.
- The project's `AGENTS.md` warns that this Next.js version differs from older ones. Read `node_modules/next/dist/docs/` before changing anything Next-specific.
- One page with sections `#top`, `#services`, `#industries`, `#process`, `#work`, `#about`, `#faq`, `#contact`, plus a footer and a floating WhatsApp link.
- Interactive parts: the header's mobile menu (`button.d2-burger`, `aria-expanded`, `#d2-menu`), the FAQ accordion (`aria-expanded`, `aria-controls="faq-<n>"`), and `ContactForm` (fields `#cf-name`, `#cf-email`, project-type radio chips, `#cf-message`, submit buttons "Send by email" and "Send on WhatsApp", a `role="status"` line). The form sends nothing to a server: it builds a `mailto:` link or opens `wa.me` with the message.
- `Reveal` fades in `[data-reveal]` elements on scroll, unless the user prefers reduced motion.
- No login and no backend. `src/lib/auth.ts`, `src/lib/firebase.ts`, `src/context/AuthContext.tsx` and the other Firebase files are empty.
- No tests and no `.github/` workflows.
- **The live site is design 2**, which exists only on branch `claude/kind-meitner-d4xw0e` (4 commits ahead of `main`). `main` still holds the older design. That branch also has an uncommitted change to `dultrix-website/.firebase/hosting.b3V0.cache`.
- AutoHeal-QA 1.0.0 is tagged `v1.0.0`, `private: true`, `UNLICENSED`, not on any npm registry. Its repository is also public.

## Goals

- A Playwright suite in the website repository that covers the page's sections, navigation, mobile menu, FAQ and contact form, with AutoHeal-QA self-healing on the interactions.
- The suite runs locally with one npm script and in GitHub Actions on every pull request and push to `main`.
- A UI change drill that applies a fixed set of simulated UI changes, rebuilds, runs the suite and reports, per change, whether AutoHeal-QA healed it or the suite failed, against what was expected.
- A written friction log of everything that was hard, unclear or missing in AutoHeal-QA while doing this.

## Non-goals

- Changing AutoHeal-QA itself. Problems found go into the friction log; fixes come in later projects.
- Testing the live production site. Tests run against a local build.
- Visual regression testing, performance testing, or testing other browsers than Chromium.
- Deploying the website from CI.
- Merging design 2 into `main`. That is the owner's decision (see Branches).

## Anti-goals

These would make the project a failure even if every test passes:

- **Healing that hides a real regression.** A drill change marked "must fail" that passes is the worst possible result. It must be reported as a failure of the drill, never as a success.
- **Any live AI call**, any API key, or any secret in the website repository, its tests or its CI.
- **Numbers that overstate the evidence.** Drill results come from simulated changes and must be labelled that way everywhere they appear.
- **Tests that send email, open WhatsApp or reach any external service.**
- Changes to the website's appearance or behaviour made only to suit the tests, beyond what the drill does in its own temporary copy.

## Constraints

- AutoHeal-QA's rules apply: AI recovery stays advisory-only and off; no live AI calls in tests or CI; no secrets logged or committed; `private: true` and `UNLICENSED` unchanged; real test counts only.
- AutoHeal-QA is used only through its public API (`autoheal-qa`, `autoheal-qa/reporter`) and its CLI, as a customer would. No deep imports from `autoheal-qa/dist/...`.
- Self-healing is off by default (`SELF_HEALING_ENABLED` defaults to `false`). The suite must turn it on explicitly.
- `resolve()` needs the primary selector or a fallback to match exactly one visible element. Fallback selectors are strings passed to Playwright as selectors.
- Node 22 or later. The local machine runs Node 24.21.0.
- Nothing is pushed or merged without the owner's approval. The owner merges pull requests.

## Approaches

| | Approach | Trade-off |
| --- | --- | --- |
| **A (chosen)** | Tests inside the website repository, AutoHeal-QA installed as a package, CI in that repository | Exactly how a customer would use AutoHeal-QA, so onboarding is tested for real. The package has to be delivered without an npm registry. |
| B | A separate test repository that tests the deployed site | Leaves the website repository untouched, but finds problems only after a deploy, has to keep AI off for production, and does not test the normal install path. |
| C | Inside the AutoHeal-QA repository, like the SauceDemo integration | Easiest, but tests no customer install and mixes Dultrix's website into the product being sold. |

The owner chose **A**.

## Decisions

Decisions marked *(owner)* were made by the owner. The rest are Claude's calls, open to correction.

1. *(owner)* Tests live in the website repository (approach A).
2. *(owner)* The project includes the UI change drill.
3. **Base branch.** The work starts from `claude/kind-meitner-d4xw0e`, because that branch holds the design that is live. The test branch is `test/autoheal-e2e`. Its pull request targets `claude/kind-meitner-d4xw0e` until the owner merges design 2 into `main`, then it is retargeted to `main`. The uncommitted `.firebase` cache change is left alone and never committed by this work.
4. **Package delivery.** Build `autoheal-qa-1.0.0.tgz` from a clean checkout of tag `v1.0.0` (`npm ci`, `npm pack`, which builds through `prepack`). Store it at `dultrix-website/vendor/autoheal-qa-1.0.0.tgz` and install it as a devDependency with `"autoheal-qa": "file:vendor/autoheal-qa-1.0.0.tgz"`. A self-hosted customer would most likely receive the product the same way. Both repositories are public, so this exposes nothing new. Record the archive's SHA-512 integrity in the friction log. Upgrading later means replacing the file. The AutoHeal-QA rule against committing `*.tgz` applies to the AutoHeal-QA repository, not here.
5. **AI recovery is off** everywhere in this project. Healing uses trusted fallbacks only.
6. **Self-healing on.** Every `resolve()` call passes `enabled: true` explicitly, so the suite does not depend on an environment variable.
7. **Test target.** Playwright's `webServer` builds the site (`npm run build`) and serves `out/` on a local port with a static file server (devDependency). Tests read `BASE_URL`, defaulting to that local server, so the drill can point the same suite at another port.
8. **Determinism.** The Playwright config sets `reducedMotion: "reduce"`, so `Reveal` shows every element at once.
9. **External services are blocked.** Tests route `**/wa.me/**` and any non-local request except the site's own assets and Google Fonts to an abort. The contact form tests check the `mailto:` and `wa.me` URLs the form builds, without leaving the page. For example: stub `window.open` and capture the `location.href` assignment through an init script, or read the built URL another way that does not navigate.
10. **CI.** One workflow, `.github/workflows/e2e.yml`, at the repository root with `working-directory: dultrix-website`. It runs on pull requests and on pushes to `main` and `claude/kind-meitner-d4xw0e`: `npm ci`, install Chromium, run the suite, upload `reports/autoheal/` and the Playwright HTML report as artifacts. It never deploys, needs no secrets and sets no AI variables. The drill does not run on every pull request: it has its own manual job (`workflow_dispatch`).
11. **Friction log location.** The friction log is product feedback for AutoHeal-QA, so it lives in the AutoHeal-QA repository: `docs/dogfood/2026-12-dultrix-website.md`, delivered in its own small pull request to `develop` at the end.
12. **Test language.** TypeScript (`.spec.ts`) with a `playwright.config.ts`, because the website is a TypeScript project. Run `npx autoheal init` first and record what it does with an existing TypeScript project in the friction log, whatever the outcome.

## Design

### 1. Setup in the website repository

New or changed files, all under `dultrix-website/` (the app folder):

- `vendor/autoheal-qa-1.0.0.tgz`
- `package.json`: devDependencies `@playwright/test@^1.64.1`, `autoheal-qa` (file dependency) and a static file server. Scripts `test:e2e` (run the suite) and `test:e2e:drill` (run the drill). The existing scripts are unchanged.
- `playwright.config.ts`: Chromium only, `reducedMotion: "reduce"`, reporters `list`, `html` (to `reports/html`) and `autoheal-qa/reporter`, `webServer` as in decision 7.
- `tests/e2e/`: the specs and a small helper that creates the runtime with `createSelfHealingRuntime(page)` and wraps `resolve()` with `enabled: true`.
- `.gitignore`: add `/reports/`, `/test-results/`, `/playwright-report/` and the drill's temporary folder.
- `README.md`: replace the create-next-app text with how to run the site and the tests.

`npx autoheal doctor` must pass in the app folder.

### 2. The suite

About 12 to 15 tests in Chromium, on desktop and on a mobile viewport where the layout changes. Each interaction with an element the drill may change goes through `resolve()` with:

- a **primary selector** in the style the site's code uses today (ids and `d2-*` classes), because that is the kind of selector a UI change breaks;
- **fallbacks** based on meaning (role and accessible name, label, `aria-controls`, visible text), with confidence values between 0.85 and 1. Order and values follow how sure the fallback is to find the same element.

After locating, every test asserts the behaviour, not just presence. For example: the menu's `aria-expanded` turns `true` and the links show; the FAQ panel opens; the built `mailto:` contains the address from `src/config/site.ts` and the entered name; a nav link scrolls its section into view. These assertions are what catches a wrong heal.

Coverage:

- the page loads with the title and every section id;
- header navigation links reach their sections;
- the mobile menu opens and closes and "Get a free quote" goes to `#contact`;
- the FAQ opens a question, and opening another closes the first;
- the contact form needs the required fields, the project-type chips select, "Send by email" builds the right `mailto:`, and "Send on WhatsApp" builds the right `wa.me` URL and status text;
- the phone, email and WhatsApp links use the details in `src/config/site.ts`.

**Baseline rule:** on the unchanged site the whole suite passes with **zero** healing events. A healing event on the baseline means a primary selector is wrong, and it is fixed before anything else.

### 3. The UI change drill

The drill answers: "When the site's UI changes, which changes does AutoHeal-QA heal, and does it still fail on real breakage?"

**Mutation catalogue:** `tests/drill/mutations.json`. Each entry has:

- `id`
- `description`
- `edits`: one or more `{ file, find, replace }` objects (files under `src/`, exact text). A real UI change often touches markup and CSS together. For example, renaming the burger's class means changing `Header.tsx` and the `theme.css` rules that hide and show it. Renaming an input id means changing both `id` and the label's `htmlFor`.
- `expected`: `"heal"` or `"fail"`
- `trap`: `true` only for trap entries (see below)
- `tests`: the titles of the tests it affects, **every** one, on every Playwright project (desktop and mobile count separately)
- `selector`: for `heal` entries, the primary selector the change breaks

The catalogue has at least 6 `heal` changes and at least 3 `fail` changes:

- **`heal` changes** are the kind developers make without changing what a user sees or can do. Every edit needed to keep the page looking and working the same is part of the entry. Examples: rename an input id together with its label's `htmlFor`; rename a `d2-*` class on a button together with its CSS; change the wrapper element around the FAQ buttons; rename the burger's class together with its CSS.
- **`fail` changes** are real regressions. Examples: remove the "Send on WhatsApp" button, change the contact email address in `site.ts`, remove the FAQ button's click handler.
- **At least one `fail` change is a trap.** The change makes one of the suite's ordinary, reasonable fallbacks match exactly one *wrong* visible element, and only the behaviour assertion catches it. The suite must not contain a deliberately weak fallback to make the trap possible; the trap is built around a fallback the suite would have anyway. If no realistic trap can be built on this site, the builder says so in the friction log rather than forcing one.

**Runner:** `tests/drill/run-drill` (Node script), started by `npm run test:e2e:drill`.

1. Run the baseline on the unchanged site. If it fails or records any healing event, stop.
2. For **each mutation separately**:
   1. Copy the app folder, without `node_modules`, `.next` and `out`, into a temporary folder that git ignores. How the copy reuses the installed `node_modules` is the builder's choice.
   2. Apply that mutation's edits in the copy. Each `find` text must occur exactly once in its file. If not, stop with an error, because the catalogue no longer matches the site's source.
   3. `npm run build` in the copy and serve its `out/` on a port of its own.
   4. Run the whole suite in the original app folder with `BASE_URL` pointing at that port, and keep its `summary.json` for this mutation.

   One build per mutation keeps every result attributable to exactly one change, and leaves the suite shaped by what the site needs rather than by the drill. With about 10 mutations this takes several minutes, which is acceptable for a drill run by hand or by `workflow_dispatch`.
3. Write `reports/drill/drill-report.json` and `reports/drill/drill-report.md`.

For each mutation, the drill compares the results of all tests against the catalogue. The verdicts are strict:

| Expected | Results | Verdict |
| --- | --- | --- |
| heal | every listed test passed, at least one recorded a healing event for `selector`, and every other test passed | **healed** |
| heal | any test failed | **not healed** (the report names the failing tests) |
| heal | every test passed, no healing event for `selector` | **mutation missed** (the catalogue is wrong) |
| fail (not a trap) | at least one listed test failed | **caught** |
| fail, trap | a listed test recorded a healing event **and** failed its behaviour assertion | **caught after wrong heal** |
| fail, trap | the listed tests failed without any healing event | **trap not triggered** (the catalogue is wrong) |
| fail | every test passed | **FALSE PASS**. The drill fails and the report shows this first. |
| any | a test **not** listed in `tests` changed result compared with the baseline | **undeclared effect** (the catalogue is wrong) |

The report header states that the results come from simulated UI changes in a temporary copy of the site, and gives the AutoHeal-QA version, the date and the baseline result. Totals are healed out of the `heal` changes and caught out of the `fail` changes.

The drill's exit code is not zero when the baseline failed, or when there is any FALSE PASS, mutation missed, trap not triggered or undeclared effect. A "not healed" result alone does not fail the drill, because it is evidence about AutoHeal-QA, not a defect of the drill.

The drill's output is never committed. The friction log quotes its summary.

### 4. Friction log

This is a Markdown file in the AutoHeal-QA repository, written while the work happens. For each item it records:

- what was attempted;
- what happened;
- the time it cost;
- a severity (blocker, annoying, minor);
- a suggested fix in AutoHeal-QA.

It ends with the drill summary and a short list of the top items for the onboarding project. Known items to check rather than assume:

- installing a package that is not on a registry;
- `autoheal init` in an existing TypeScript project;
- having to wrap each locator in `resolve()` with explicit fallbacks;
- self-healing being off by default;
- what `summary.json` makes easy or hard to read for the drill.

### 5. Branches and pull requests

- **Website:** branch `test/autoheal-e2e` from `claude/kind-meitner-d4xw0e`, one pull request (see decision 3).
- **AutoHeal-QA:** this design document and the implementation plan are committed on a docs branch from `develop`. The friction log follows in a later pull request to `develop`.
- Nothing is pushed until the owner says so.

## Success criteria

- `npm run test:e2e` passes locally and in CI on the website, with zero healing events on the baseline. The real counts are reported.
- `npm run test:e2e:drill` runs from a clean checkout and produces a report with no FALSE PASS and no missed mutation. Whatever the healed count is, it is reported as it is.
- `npx autoheal doctor` passes in the website's app folder.
- No AI call, no secret and no external request is made by any test.
- The friction log exists, and every item in it has a suggested fix.

## Left to the builder

- The exact selectors, fallbacks and confidence values, as long as they follow section 2.
- The static file server package and ports.
- How the drill copy reuses `node_modules`.
- How the contact form tests capture the built URLs without navigating.
- The exact mutation catalogue entries, within the rules of section 3.
