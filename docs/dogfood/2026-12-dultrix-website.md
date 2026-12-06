# Friction log: AutoHeal-QA 1.0.0 on the Dultrix website

This log was written during the trial, task by task. Times are approximate, mostly reconstructed after the fact; where a time is unknown it says "not measured".

Every item has the same five fields: Attempted, What happened, Time cost, Severity (blocker, annoying or minor) and Suggested fix in AutoHeal-QA. Each item carries an origin label:

- **AutoHeal-QA**: a problem in the library, its CLI or its docs.
- **Website / tooling**: a problem in the Dultrix website, Next.js, ESLint, npm or Playwright. These stay in the log because the onboarding project will meet them too, but they are not defects in AutoHeal-QA.

No blocker was met in this trial.

## What worked

A3 moved here: it was a positive result, not a problem. Remaining Part A numbers are unchanged, so there is no A3.

### `autoheal doctor` accepts a `.ts` Playwright config (was A3)
**Origin:** AutoHeal-QA (CLI)
**Attempted:** `npx --no-install autoheal doctor` with `playwright.config.ts`.
**What happened:** Five PASS lines (Node.js, npm, Playwright dependency, Playwright configuration, AutoHeal reporter), exit 0. No workaround needed.
**Time cost:** none.

## Part A. AutoHeal-QA problems

### A1. Installing from a `.tgz` that is not on a registry
**Origin:** AutoHeal-QA (distribution)
**Attempted:** Build the 1.0.0 archive from the repository and install it into the website: `git archive v1.0.0`, `npm ci`, `npm pack`, then `npm install -D @playwright/test@^1.64.1 http-server@^14.1.1 ./vendor/autoheal-qa-1.0.0.tgz`.
**What happened:** It worked first time. The archive is about 84 KB packed, prepack built `dist/`, the peer dependency (`@playwright/test ^1.64.1`) was satisfied with no peer warning, and npm deduped to one Playwright copy, 1.65.2. There is no documented recipe for installing from an archive, so the steps above were worked out by hand, and the integrity value (see the end of this log) had to be read from `npm pack --json` and recorded by hand. The docs also do not say which Playwright versions were tested, and customers will get the newest release.
**Time cost:** `npm ci` of the export about 10 s; `npm install` in the website about 1 min 23 s; building the archive end to end not measured.
**Severity:** minor
**Suggested fix in AutoHeal-QA:** Add a short "install from a tarball" recipe (pack, integrity, install) to GETTING_STARTED, and state the tested Playwright range in the README.

### A2. `autoheal init` writes CommonJS files and a config that ignores the project layout
**Origin:** AutoHeal-QA (CLI)
**Attempted:** `npx --no-install autoheal init` in a TypeScript (ESM-style) Next.js project with no Playwright config.
**What happened:** Output, in full:

```
AutoHeal QA - Project Initialization

Project: <project>

CREATED playwright.config.cjs
CREATED tests/autoheal.example.spec.cjs

Initialization complete.

Next steps:
  npx playwright test
  npx --no-install autoheal doctor
```

It created a `.cjs` config (`testDir: "./tests"`, `browserName: "chromium"`, list + `autoheal-qa/reporter`, no `baseURL`, no `webServer`, no `.ts` option) and a starter spec that uses `page.setContent` and so never touches the real app. It also created the `tests/` folder. It did not detect TypeScript, did not offer a `.ts` config, and did not touch `package.json`. I deleted both files by name and the empty `tests/` folder it had created.
**Time cost:** about 3 minutes.
**Severity:** annoying
**Suggested fix in AutoHeal-QA:** Detect `tsconfig.json` and offer `--ts` or generate `playwright.config.ts` and a `.spec.ts`. Print a note that the generated config has no `baseURL`/`webServer` and must be adapted. Consider a starter test that does not need the app but says so.

### A4. Every locator has to be wrapped in `resolve()` with explicit fallbacks
**Origin:** AutoHeal-QA (API shape)
**Attempted:** Use self-healing in a suite of 30 tests (27 pass, 3 skip by design) written as ordinary Playwright tests.
**What happened:** There is no way to turn healing on for `page.locator()` as a whole. Each locator the suite wants healed goes through `locator.resolve(primary, fallbacks, options)` from `createSelfHealingRuntime(page)`, and the fallbacks are written by hand. The trial wrapped this once in a `heal(primary, fallbacks)` fixture in `tests/e2e/support/fixtures.ts`, which worked well, but every test then spells out its fallback list. Each primary and fallback pair has to be thought through, and a weak fallback is the way a wrong heal happens (see A8).
**Time cost:** not measured (part of writing the suite).
**Severity:** annoying
**Suggested fix in AutoHeal-QA:** Ship a ready-made Playwright fixture (for example `autoheal-qa/playwright` exporting a `test` with a `heal` fixture) so projects do not write their own wrapper, and document the recommended pattern for writing fallbacks.

### A5. Self-healing is off by default, and the failure message is the only hint
**Origin:** AutoHeal-QA (defaults)
**Attempted:** Use `resolve()` without passing `enabled`.
**What happened:** In `SelfHealingLocator`, `enabled` falls back to `SELF_HEALING_ENABLED`; when that variable is unset or empty the result is `false`, and a failing primary then throws "Primary locator unavailable and self-healing disabled". A project that installs AutoHeal-QA and writes fallbacks therefore gets no healing at all until it either sets the variable or passes `enabled: true`. The website suite passes `{ enabled: true, timeoutMs: 2000 }` explicitly in its `heal` fixture so a run never depends on the environment. The cause is easy to find in the error message once it appears, but nothing in `init` or `doctor` mentions it, and a suite that never fails never shows that healing is inactive.
**Time cost:** not measured.
**Severity:** annoying
**Suggested fix in AutoHeal-QA:** Have `doctor` print whether healing is enabled in the current environment, mention `SELF_HEALING_ENABLED` and the `enabled` option prominently in GETTING_STARTED, and have the starter spec from `init` pass `enabled: true`.

### A6. `docs/API.md` is missing from the installed 1.0.0 package
**Origin:** AutoHeal-QA (docs)
**Attempted:** Read `node_modules/autoheal-qa/docs/API.md` for the `createSelfHealingRuntime` / `resolve` signatures.
**What happened:** The 1.0.0 package ships only `docs/CLI.md` and `docs/GETTING_STARTED.md`. No API reference. I read `dist/src/**/*.d.ts` instead (`HealingOptions` = `timeoutMs`, `minimumConfidence`, `enabled`, `aiRecovery`).
**Already fixed, do not re-file:** This is true for 1.0.0 only. AutoHeal-QA `develop` already includes the API reference in the package (PR #62, "build(package): include the API reference in the package"); it is unreleased and listed under `[Unreleased]` in CHANGELOG.md. The remaining open part is the TSDoc below.
**Time cost:** about 3 minutes.
**Severity:** annoying (for 1.0.0)
**Suggested fix in AutoHeal-QA:** Release the fix from PR #62, and add TSDoc to the `HealingOptions` fields (units, defaults).

### A7. Reporter console output is long for a run with no healing
**Origin:** AutoHeal-QA (reporter)
**Attempted:** `npx playwright test` with the `autoheal-qa/reporter`.
**What happened:** After the Playwright list output the reporter prints 16 lines, 12 of them AI-recovery counters, all zero, although AI recovery is off.
**Time cost:** none.
**Severity:** minor
**Suggested fix in AutoHeal-QA:** Hide the AI counters when AI recovery is disabled, or add a one-line summary.

### A8. A wrong heal looks exactly like a right one (trap built for the drill)
**Origin:** AutoHeal-QA (healing evidence)
**Attempted:** Build a trap per the spec without adding any fallback to the suite: a change that makes an existing, reasonable fallback match exactly one wrong visible element.
**What happened:** The trap is a refactor that renames the name and email ids to `contact-name`/`contact-email` and swaps the two labels' `htmlFor` by mistake (a copy-paste slip that looks the same on screen). The primaries `#cf-name` and `#cf-email` break; the suite's existing fallbacks `role=textbox[name="Your name"]` and `role=textbox[name="Email"]` each match exactly one visible element, the wrong one. `summary.json` records them as ordinary heals at confidence 0.95. "required fields block sending" still passes after the wrong heal; the mailto and WhatsApp tests fail only on the status-text behaviour assertion (the email field holds "Test Visitor", so the browser blocks the submit). Verdict: caught after wrong heal.
**Time cost:** about 15 minutes to reason it out.
**Severity:** annoying
**Suggested fix in AutoHeal-QA:** Document that a heal proves only that a fallback matched one visible element, not that it is the intended one, and that behaviour assertions must follow. Optionally record a fingerprint of the healed element (tag, id, name attribute, accessible name) in the healing event, so a report reader can see that `#cf-name` healed onto `input[name="email"]`.

### A9. What `summary.json` makes easy or hard for the drill
**Origin:** AutoHeal-QA (report format)
**Attempted:** Use `reports/autoheal/summary.json` as the only result source for the drill's per-mutation verdicts.
**What happened:** Easy: every test record has `project`, `status` and its own `healingEvents` with `primarySelector`, and heals are kept on tests that later fail, so "healed", "not healed" and "caught after wrong heal" fall straight out of it. Hard: (1) the output path is fixed relative to the working directory, with no option to send one run's summary elsewhere, so the runner deletes the stale file before each run (otherwise a run that writes nothing would reuse the previous summary) and copies it to `reports/drill/<id>/summary.json` after; (2) `title` is `" > desktop > file.spec.ts > test name"`, with a leading separator and the project and file repeated inside it, so the drill keys tests by project plus the last segment; (3) the healing event does not say which element was matched (see A8).
**Time cost:** about 10 minutes.
**Severity:** minor
**Suggested fix in AutoHeal-QA:** Add a reporter option (or environment variable) for the summary path; add `file` and `titlePath` fields to each test record instead of a joined `title`; add the matched element's fingerprint to healing events.

### A10. Healing log lines hide the selectors, and a failed primary costs the full timeout
**Origin:** AutoHeal-QA (logging)
**Attempted:** Check the healing evidence after the fallback test.
**What happened:** `summary.json` `healing.events[]` shows primary selector, recovered selector, strategy and confidence: very easy. The console WARN lines show hashed ids (`sel:216a8c9d226f`) instead of selectors, so the console alone cannot tell which locator healed. Also, a failed primary costs the full `timeoutMs` (2 s), so the fallback test takes about 3-4 s versus about 1 s.
**Time cost:** none.
**Severity:** minor
**Suggested fix in AutoHeal-QA:** Optionally print the readable selectors in the console WARN, or document the hashing and the timeout cost.

### A11. `heal()` cannot resolve a collapsed (zero-height) element
**Origin:** AutoHeal-QA (behaviour and error message)
**Attempted:** Resolve the FAQ answer panel `#faq-1` with `heal` before opening it, to assert `aria-hidden="true"` first.
**What happened:** Resolve failed with "Self-healing failed for locator" even though `#faq-1` exists, because collapsed panels have zero height and are treated as unavailable (primary locator unavailable, fallback also failed). The error does not say that visibility was the reason.
**Time cost:** about 5 minutes.
**Severity:** minor
**Suggested fix in AutoHeal-QA:** Document that resolve requires a visible element, offer a state option (attached vs visible), and mention the failed visibility check in the error message.

### A12. Docs gaps that the trial would have saved time on
**Origin:** AutoHeal-QA (docs)
**Attempted:** Capture a `mailto:` navigation without leaving the page, run the drill from a nested copy of the site, and use the fixture with Next.js's ESLint config.
**What happened:** All three worked, and none of them is a defect in AutoHeal-QA, but a reader has to find each out alone:
- **`mailto:` capture.** Submitting the email form (desktop and Pixel 7 projects) with `page.on("request")`, `page.on("framenavigated")` and a CDP `Page.frameRequestedNavigation` listener attached: `page.on("request")` (registered on the context in the fixture) reports the full `mailto:` URL, followed by `requestfailed`; the page stays on the original URL and no `framenavigated` fires. CDP also reports it but is not needed. `route()` never sees the `mailto:` request, so the blocked-request guard neither blocks nor records it. The test asserts the real mailto URL. `window.open` is captured with an init script. About 5 minutes.
- **Drill from a nested copy.** Each mutated copy is built in `.drill/work` (inside the app folder) with no `node_modules` of its own, so Node resolves up to the app's `node_modules`. It built first time, in about 13 s per mutation (`next build`, Turbopack); the fallbacks (a directory junction, then `npm ci` in the copy) were ready but not needed. About 5 minutes.
- **Fixture argument `use` and lint** (see B1).
**Time cost:** about 10 minutes in total, as above.
**Severity:** minor
**Suggested fix in AutoHeal-QA:** Add a short recipe section to GETTING_STARTED: "testing mailto: and window.open without leaving the page", and "running a UI-change drill from a nested copy needs no install of its own".

### A13. A heal-based test can pass with labels and targets mismatched (found in review of the drill)
**Origin:** Website test design, but AutoHeal-QA's guide should warn about it
**Attempted:** Found while building the drill, confirmed in review: "header links reach their sections" resolved each link by its primary `.d2-menu a[href="#<id>"]` and asserted only that `section#<id>` scrolled into view; the mobile menu test only checked that the Services link was visible.
**What happened:** If the hrefs of "Services" and "Industries" were swapped in `Header.tsx`, every primary selector would still match, with no healing event, each click would reach the section its href names, and the tests would pass: a FALSE PASS. Healing is not involved: this is a test-design gap that a locator chosen by a structural attribute (href) hides. Fix: both tests now assert `toHaveText(label)` on the resolved link before using it (no selector, fallback or confidence changed; unchanged site still 27 passed / 3 skipped with only the 2 deliberate heals). The drill gained the fail entry `nav-hrefs-swapped`, which is now caught: `Expected: "Services"`, `Received: "Industries"` on desktop and mobile.
**Time cost:** about 15 minutes.
**Severity:** annoying (a silent false pass in the suite, independent of AutoHeal-QA)
**Suggested fix in AutoHeal-QA:** In the getting-started guide, recommend that after `resolve()` a test asserts what the user sees (text or accessible name) on the resolved element, not only where it leads, especially when the primary selector is an href or id. The same assertion guards against a fallback healing onto a wrong element (A8).

### A14. A required-fields test could false-pass, and CI first ran neither lint nor the drill's unit tests (found in the final review)
**Origin:** Website test design and CI (not the library), but AutoHeal-QA's guide should cover both
**Attempted:** Final whole-branch review of the suite and `.github/workflows/e2e.yml`.
**What happened:** Two gaps, both now fixed. (1) "required fields block sending" checked the captured mailto list straight after `click()`, but the request reaches Node asynchronously, `checkValidity()` is false whenever `required` exists even if validation is bypassed (`noValidate`), and the status line was never checked, so a regression that skipped validation could still pass. The test now also asserts that the first required field has focus and that the status region stays empty, before the mailto list check; with `noValidate` temporarily added to the form it fails at the focus assertion, and the source change was reverted. (2) CI ran only `npm run test:e2e`: lint and the drill's unit tests were never run, and the drill job's 30 minute limit was shorter than the roughly 20 minute local run plus install time. The e2e job now runs lint and the drill unit tests first, and the drill limit is 60 minutes.
**Time cost:** not measured.
**Severity:** annoying (a silent false pass and unchecked CI, independent of AutoHeal-QA)
**Suggested fix in AutoHeal-QA:** Add to the guide how to assert that a submit was blocked (positive evidence such as focus on the first invalid field and an empty status, not only the absence of an event), and ship a GitHub Actions template that runs lint, unit tests and the suite, with a timeout sized for the drill.

## Part B. Website and tooling problems (not AutoHeal-QA defects)

### B1. `npm run lint` failed on the Playwright fixtures file
**Origin:** Website / tooling (eslint-config-next 16, `react-hooks/rules-of-hooks`)
**Attempted:** Run `npm run lint` before committing the drill.
**What happened:** Three pre-existing errors in `tests/e2e/support/fixtures.ts`: the `react-hooks/rules-of-hooks` rule reads Playwright's fixture argument `use` as React's `use()` hook, a false positive. Fixed in `eslint.config.mjs` by turning that rule off for `tests/**` (no test changed). The same commit adds `.drill/**`, `reports/**`, `test-results/**` and `playwright-report/**` to ESLint's global ignores so lint never scans mutated copies.
**Time cost:** about 5 minutes.
**Severity:** minor
**Suggested fix in AutoHeal-QA:** None in the library. Note in GETTING_STARTED that a Next.js project's ESLint config flags the fixture `use` argument, with the two-line override.

### B2. npm warns about install scripts and deprecations of unrelated packages
**Origin:** Website / tooling (Next.js, ESLint, http-server)
**Attempted:** The install in A1.
**What happened:** `npm warn install-scripts 2 packages have install scripts not yet covered by allowScripts` (sharp, unrs-resolver). These come from Next.js and ESLint, not from AutoHeal-QA. Also `npm warn deprecated whatwg-encoding@2.0.0` came from http-server, and `npm audit` reported 19 vulnerabilities (mostly in the dev tool tree, not examined). AutoHeal-QA itself added only the `dotenv` runtime dependency.
**Time cost:** about 1 minute reading.
**Severity:** minor
**Suggested fix in AutoHeal-QA:** None. Possibly mention in the docs that the archive install needs no install scripts.

### B3. Next.js warns about two lockfiles when building the drill's nested copy
**Origin:** Website / tooling (Next.js, Turbopack)
**Attempted:** `next build` in `.drill/work`, inside the app folder.
**What happened:** Next printed a warning that it found two lockfiles and inferred the app folder as the workspace root. The build output still went to `.drill/work/out`. The whole drill (baseline plus 12 mutations, one build and one full suite run each) took about 8 minutes in the first run, about 12 minutes in a later run and about 20 minutes in the final run (same machine; not investigated).
**Time cost:** none beyond the above.
**Severity:** minor
**Suggested fix in AutoHeal-QA:** None.

## Drill summary (simulated UI changes)

Real output of `npm run test:e2e:drill` on 2026-12-06 (final run for this log, started 09:40, finished 10:00, about 20 minutes), exit code 0. These results come from simulated UI changes, each built and served from a temporary copy of the site, not from real releases. AutoHeal-QA 1.0.0. Baseline on the unchanged site: 27 passed, 0 failed.

Healed 7 of 7 heal changes. Caught 5 of 5 fail changes.

Caveat: the heal changes and the role/name-based fallbacks were designed together, and by the spec's definition a heal change does not change what a user sees. So 7 of 7 shows that the mechanism works for anticipated renames; it is not a healing rate for arbitrary UI changes.

| Mutation | Expected | Verdict | Description | Notes |
| --- | --- | --- | --- | --- |
| `name-field-id-rename` | heal | healed | Rename the name input's id from cf-name to contact-name, together with its label's htmlFor. |  |
| `message-field-id-rename` | heal | healed | Rename the message textarea's id from cf-message to contact-message, together with its label's htmlFor. |  |
| `burger-class-rename` | heal | healed | Rename the menu button's class from d2-burger to d2-menu-toggle in Header.tsx and in every theme.css rule that styles it, shows it on small screens and animates its bars. |  |
| `faq-item-class-rename` | heal | healed | Rename the FAQ item class from d2-faq-item to d2-faq-entry in Faq.tsx and in its theme.css rules. |  |
| `email-button-class-rename` | heal | healed | Rename the form's email button class from d2-btn-primary to d2-btn-submit, in the prop page.tsx passes and in its theme.css rules. |  |
| `menu-id-rename` | heal | healed | Rename the header menu's id from d2-menu to site-menu, together with the menu button's aria-controls. No CSS uses #d2-menu. |  |
| `chip-class-rename` | heal | healed | Rename the project type chip class from chip to choice-chip in ContactForm.tsx and in its theme.css rules. |  |
| `whatsapp-button-removed` | fail | caught | Remove the "Send on WhatsApp" button from the contact form: the button and the form-actions closing tag go into a JSX comment, and the closing tag is written again after it. | Failed as expected: desktop > send on WhatsApp builds the wa.me link<br>Failed as expected: mobile > send on WhatsApp builds the wa.me link |
| `contact-email-changed` | fail | caught | Change contactEmail in site.ts to hello@dultrix.example, so every mailto link and the form's mailto point at the wrong address. | Failed as expected: desktop > phone, email and WhatsApp links use site details<br>Failed as expected: mobile > phone, email and WhatsApp links use site details<br>Failed as expected: desktop > send by email builds the mailto link<br>Failed as expected: mobile > send by email builds the mailto link |
| `faq-click-handler-removed` | fail | caught | Remove the FAQ question button's onClick, so questions no longer open or close. | Failed as expected: desktop > a question opens its answer<br>Failed as expected: mobile > a question opens its answer<br>Failed as expected: desktop > opening another question closes the first<br>Failed as expected: mobile > opening another question closes the first |
| `nav-hrefs-swapped` | fail | caught | Swap the hrefs of the Services and Industries header links in Header.tsx's links array: the labels stay, so "Services" now goes to #industries and "Industries" to #services. | Failed as expected: desktop > header links reach their sections<br>Failed as expected: mobile > mobile menu opens and closes |
| `trap-name-email-labels-swapped` | fail (trap) | caught after wrong heal | Trap. A refactor renames the name and email inputs' ids to contact-name and contact-email, and swaps the two labels' htmlFor by mistake. The page looks the same, but the "Your name" label now names the email input and "Email" names the name input, so the suite's role=textbox fallbacks each match exactly one wrong visible field. | Healed then failed: desktop > send by email builds the mailto link (#cf-name, #cf-email)<br>Healed then failed: mobile > send by email builds the mailto link (#cf-name, #cf-email)<br>Healed then failed: desktop > send on WhatsApp builds the wa.me link (#cf-name, #cf-email)<br>Healed then failed: mobile > send on WhatsApp builds the wa.me link (#cf-name, #cf-email) |

## Facts

- Archive: `autoheal-qa-1.0.0.tgz`, built from `git archive v1.0.0` then `npm ci` and `npm pack` (prepack built `dist/`).
- Archive integrity (from `npm pack --json`): `sha512-g/CK6Ho2h6vA0SRERwzQQVBYqeU76zhZKn6kd1Ts/Pd0JqUbO2ewe8juuDPYNjAD2UrYdg2LzzdvsCR1zOT8Qw==`
- shasum: `a1ccb3f17ce883d6a7a38ed0327ddb3ff7fbac4b`
- Size: 84,501 bytes packed; 370,546 bytes unpacked; 174 files. `tar -tzf` lists `package/dist/src/index.js`.
- Chromium was already installed, so `playwright install chromium` took 3 s.
- Installed versions: autoheal-qa 1.0.0, @playwright/test 1.65.2, http-server ^14.1.1, Node 24.21.0, npm 11.19.0.
- Real suite counts, final run from a clean state: `npm run lint` exit 0; `npm run build` exit 0; `npm run test:e2e` 27 passed, 3 skipped, 0 failed (30 tests, 2 projects); `npm run test:drill:unit` 53 passed, 0 failed.
- Drill totals line (simulated UI changes): Healed 7 of 7 heal changes. Caught 5 of 5 fail changes. (Baseline 27 passed, 0 failed; drill exit code 0.) Same caveat as above: 7 of 7 is the mechanism on anticipated renames, not a healing rate for arbitrary UI changes.

## Top 5 for the onboarding project

Highest impact first, all AutoHeal-QA items.

1. **A4 and A5: a ready-made Playwright fixture, and healing enabled visibly.** Every project writes its own `heal` wrapper and has to know that healing is off unless `enabled: true` or `SELF_HEALING_ENABLED=true`. Ship the fixture, make `doctor` report the setting.
2. **A8, A13 and A14: say that a heal is not proof, and recommend asserting visible text after `resolve()`.** The worst findings in the trial were a wrong heal and two false passes that look like green results. Add the guidance to GETTING_STARTED, and add an element fingerprint to healing events.
3. **A2: `autoheal init` for TypeScript projects.** Detect `tsconfig.json`, generate `.ts` files, and say that `baseURL`/`webServer` must be added.
4. **A6 and A1: documentation that ships and an install recipe.** Release the API reference from PR #62, add TSDoc to `HealingOptions`, and document installing from a tarball with the tested Playwright range.
5. **A9: a reporter that suits automation.** A configurable summary path, `file` and `titlePath` fields instead of a joined `title`, and readable selectors in the console.
