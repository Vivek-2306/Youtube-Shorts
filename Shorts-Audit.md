# YouTube Shorts workflow audit

**25 December 2026 · Source file `all-in-one(2).json` · Revised copy `Shorts-Strict.json`**

The original workflow could send a draft to Remotion even when the fact-check could not be read. It could also select a weak hook, delete the longest middle scene to hit a duration target, or send revised frames for approval without inspecting them. The revised workflow stops on these failures. It leaves the original export untouched.

**Status** — Offline checks passed. The copy is inactive, uploads default to private, Telegram approval is enabled, and a timeout skips the video. No live services were called for testing. The model names, credentials, renderer, actual speech timing, and YouTube response still need a private integration test.

## First private test

1. Import the JSON into a new workflow. Keep it inactive while testing. It retains the existing form and Telegram paths, `make-a-short` and `shorts-topic`. Avoid activating two copies on those paths or running both schedules. Confirm the webhook is accessible only to the callers you intend. The original webhook has no authentication configured in the export and can accept a source link.
2. In **Config**, check model access for `claude-haiku-5-5` and `claude-sonnet-5-5`. Reconnect **Anthropic API key** using the `x-api-key` header, **YouTube account**, **Telegram bot**, and **Google Sheets account** if used. The export contains credential references with blank IDs. Replace `YOUR_TELEGRAM_CHAT_ID` in **Telegram: Notify**. Set the actual channel name and handle as fallbacks.
3. Verify the existing Remotion service at `http://renderer:3000` and its Telegram configuration. The render response must include `id`, an HTTP(S) `videoUrl`, and a numeric `durationSec`. The captions branch expects `srt`. The review endpoint must supply `reviewRequest.messages` with one user message containing the labeled image blocks. A text-only response stops the review.
4. Leave `sheetId` empty to skip history, planning and sheet-based research. To enable learning, use the existing history sheet as the first tab. Set up Plan and Stats as in your project. The plan refill expects a header and at least one dated row. The research branch creates missing growth tabs. The revised workflow writes generated sheet text as literal values.
5. In **Run manually**, choose **Tech** and **Explained in 40 Seconds**. Enter “How checkout retries avoid duplicate orders” with the angle “A lunch order saves successfully, but the receipt is lost.” Inspect **Apply Fact-check**, **Require editorial pass** and **Confirm final video**. For a test without a YouTube upload, choose **Skip** in Telegram. Skip still marks the topic as skipped. A manual run can use paid API calls and can update connected sheets.
6. Before replacing the active copy, listen to the voice, check subtitle timing, watch the first frame muted, and check that the exact video in Telegram matches the reviewed job. Use a separate test sheet if you need to keep production history untouched.

## What the viewer should experience

| Moment | Enforced or reviewed | Example for the checkout Short |
|---|---|---|
| Opening | Three different 2–8 word alternatives. Each must lead into the same story. | “Your receipt vanished. Should you retry?” |
| Setup | One recognizable situation with a consequence. | “The shop saved your lunch order. The reply never reached your phone.” |
| Middle | A test changes the viewer’s expectation. The editor must quote the turn from the narration. | “Your phone sends the same order label again. What if it sent a new one?” |
| Payoff | Give the answer in the body before the invitation. The editor must identify its precise scene and words. | “The shop finds the saved order and returns its receipt. A new label could create another order.” |
| Invitation | One brief, specific invitation to like **or** subscribe. | “Subscribe for more checkout design puzzles.” |
| Last line | Return to the original situation with a useful conclusion. | “Keep the same label. Two taps, one lunch.” |

These are illustrative lines, not a complete timed script. The example assumes this shop enforces a unique order label and reuses the result. The workflow itself cannot guarantee viewer retention, likes or subscriptions.

### Editorial settings chosen for this copy

- All selected hooks need **truth ≥ 9/10** and **stopping power, clarity and payoff ≥ 8/10 each**. Among those that qualify, the highest combined score wins. Zero qualifying hooks stops the run.
- The final editor separately scores opening, middle, payoff, ending, clarity, originality, visual match and engagement. **Every dimension must reach 8/10**. A blocker, metadata mismatch, unrelated topic or unverified evidence reference overrides a high score.
- `ctaPlacement: 'auto'` puts one spoken invitation at the start of the outro for tech shows other than Tech Disasters. It follows the body’s answer and leaves the last line for the callback. Other formats put it in the description. Set `'description'` or `'spoken'` to apply that preference everywhere. The creator’s discussion question stays separate.
- The draft must fit the original timing estimate within 76% of the target through target plus 8 seconds. The chosen voice pace is checked again. Actual duration must be at least 70% of target and no longer than target plus 15 seconds. No time adjustment deletes scenes. These are editorial tolerances and can be tuned from measured speech.
- Approval and frame review are independent. With frame review enabled, switching Telegram approval off does not bypass it. Turning frame review off explicitly skips image inspection.

## All 19 original Claude calls

Every active call now requires a complete assistant response ending in `end_turn`, one nonempty JSON text block, expected keys and types, and stage-specific checks. Refusals, truncation, duplicate keys, extra prose and malformed JSON stop the affected execution. Optional calls with no work use a separate branch. A failed active call never becomes an intentional skip.

| Call | What is checked |
|---|---|
| Sort Topic | Valid content category, explicit user choice, title length and appropriate wiki field. |
| Pick Topic | A real candidate index or the requested tech title and pillar. Invalid replies cannot silently choose index zero. |
| Competitor Brief | Bounded claims about packaging, original angle and at least one opportunity. No comparison with fewer than two qualifying results. Titles and thumbnails are limited evidence. |
| Creative Director | Eligible show and short rationale. A source-dependent format requires an article. No silent change of a forced show. |
| Write Script | Title, summary, screen title, question, tags, CTA, three hooks, exact arc length, supported scene fields, timing and ending. Comparison rounds can repeat when the show requires them. |
| Script Critic | Typed score, reasons, presenter decision when applicable, and up to three edits. Low scores require edits. Scene cuts are forbidden. The final editor checks the result. |
| Beat Check | Consistent comparison verdict, bounded changes, duplicate edit protection and preservation of the arc. Skips without a brief. |
| Fact-check | Full corrected scenes, three complete scorecards, summary, issues and unresolved items. The workflow rejects unresolved items and never restores a longer unchecked draft. |
| Fact-check (2nd round) | Any reported correction or changed content triggers a second pass. It must confirm the corrected version without another change or new issue. |
| Visual Plan | Scene eligibility, catalog component, allowed properties, timing cues and component-specific bounds. Examples include sorted inputs, graph references and probabilities. |
| Story Plan | Room and cast references, ordered coverage of every interior scene, drawing types and narration cues. A screen view requires an existing animation. |
| Art Director | Offered looks, existing cards, presenter settings, pace, theme and suitable code scenes. Skips story layouts or when nothing needs choosing. |
| Frame Review | Requires real image blocks in the request, matching reported image count, issue list and a cover reference from the supplied labels if selected. Unmapped or unrepairable issues block delivery. |
| Fix Text | Only flagged scene indexes and existing display fields may change. Keep item counts, word order, numbers and key qualifiers. No narration changes. One re-render maximum. |
| Plan Topics | One result per non-news slot in order, distinct normalized topics and specific angles. News-only plans skip the LLM. |
| Hook Patterns | Every new outlier accounted for, permitted pillar, neutral topic and an abstract title structure with a placeholder. |
| Style Labels | Only the supplied thumbnail indexes, including gaps, and valid style and format choices. |
| Lesson Writer | Two or more distinct known video IDs per lesson, numeric evidence, fresh examples for older retained lessons and one follow-up per eligible hit. Likes, comments and subscriber rates now inform the prompt. |
| Reply Drafts | Complete comment coverage, explicit skip or reply, word limit, and checks for links, contact patterns and engagement requests. Telegram approval remains separate from drafting. |

## Three added calls

| New call | When it runs |
|---|---|
| Final Editor | Before the first render. Reviews the chosen hook and full assembled script, visuals, metadata, source and CTA. Requires grounded turn and payoff quotes and an ordered scene audit. |
| Final Editor after fix | Only after a proposed text repair. Compares the revised script against its pre-repair version before spending time on another render. |
| Revised Frame Review | Only after re-rendering. Fresh images must be clean. Approval, download, captions and Instagram cover then use the reviewed revision. |

**Cost and failure behavior.** A normal completed video adds one editor call. A correction can trigger earlier fact confirmation, and a text repair adds two more review calls. HTTP failures can retry up to three total attempts. Schema or editorial failures stop with a `STRICT` error instead of creating an unbounded model retry loop. Look at the named failed stage and its upstream response in Executions. For a source problem, supply a readable article. For a score failure, revise the angle or example. Do not rerun a workflow that already uploaded a video without checking the YouTube result first.

## Verification record

| Offline check | Result |
|---|---|
| Workflow graph | 195 nodes, 209 connections, six entry points. All executable nodes reachable. |
| Syntax | 80 JavaScript Code nodes compiled and 104 expression fragments parsed in Node.js. |
| Model contract checks | 22 of 22 calls exercised, 54 valid mocked calls and 307 expected rejection cases. Many rejection cases intentionally repeat the same malformed envelope across all calls. |
| Format coverage | Structural fixtures for all nine tech shows, Origins, Maps and Business. Fixtures validate layout contracts, not creative quality. |
| Upload routing | 12 graph checks, including mandatory editorial review and both repair checks. Tested clean and repaired video selection with synthetic renderer responses. |
| Provider formatting | 16 calls request a JSON schema from Claude. Six variable-shape calls use local validation for scripts, both fact rounds, animation, story and text repair. All 22 also run local checks. |

To reproduce the offline checks, place the delivered JSON and `Shorts-Checks.cjs` in one directory and run `node Shorts-Checks.cjs` with Node.js 24. The test verifies the exact JSON file digest before running its Code nodes with simulated n8n inputs. A re-export or edit changes that digest. The checks do not require service credentials.

**Limits.** These checks did not import into your n8n server, call Claude, retrieve production data, render a Short or publish anything. The final editor uses the configured fact model in a fresh call. An exact source excerpt establishes that the words exist, not that every claim follows from them. Unsourced evergreen tech examples still rely on model judgment. Sampled stills cannot establish audio quality or detect every frame-level problem. The renderer and its project files were outside this export. A strict rejection can delay a scheduled Short. Keep approval enabled during rollout.

For the first published batch, group comparable topics and lengths. Compare average percentage viewed, likes per 1,000 views, and subscribers gained per 1,000 views. Change one creative choice at a time, such as spoken versus description-only invitations. The scores above are internal editorial thresholds, not YouTube ranking rules.

## Implementation references

- [Claude Messages stop reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons) and [structured JSON output](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
- [n8n Code node](https://docs.n8n.io/code/code-node/), [HTTP Request node](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.httprequest/) and [Switch node](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.switch/)

