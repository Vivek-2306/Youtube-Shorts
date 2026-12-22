# n8n Workflow Review & Optimization Guide: "Shorts: All in One"

This document consolidates the technical audit, reliability fixes, architectural optimizations, and content strategy recommendations for the **Shorts: All in One** n8n workflow.

---

## 1. Critical Bugs & Race Conditions

### Fix the Race Condition in `Telegram: Notify`
* **Issue:** `Upload to YouTube` branches in parallel to `Upload Captions` and `Needs Schedule?`. `Upload Captions` then branches in parallel to `Mark Topic Used` (which immediately triggers `Telegram: Notify`) and `Pick Playlist` (which executes 2–4 sequential YouTube API calls). Because `Telegram: Notify` checks `ran('Schedule Publish')` and `ran('Add to Playlist')`, it will almost always fire *before* those branches finish, resulting in missing status lines or false warnings.
* **Fix:** Converge `Schedule Publish`, `Add to Playlist`, and `Upload Captions` into a **Merge** node (mode: *Wait for all inputs*) before running `Mark Topic Used` and `Telegram: Notify`.

### Eliminate Wasted Retries When `sheetId` Is Empty
* **Issue:** `Read Topic History`, `Read Content Plan`, `Log to Sheet`, and `Update Plan Status` default to `NOT_SET` in the URL and rely on `onError: "continueRegularOutput"`, while also having `retryOnFail: true` (`maxTries: 3`, `waitBetweenTries: 5000`). When `sheetId` is blank, each node wastes ~10–15 seconds retrying guaranteed 404s.
* **Fix:** Gate the Google Sheets branches with an **IF** node checking `{{ Boolean($('Config').first().json.sheetId) }}`, or disable retries when `sheetId` is empty.

### Standardize Telegram Notification Paths
* **Issue:** `Telegram: Notify` uses the native Telegram node with a hardcoded placeholder (`YOUR_TELEGRAM_CHAT_ID`), whereas `Telegram: Plan Added` posts to `http://renderer:3000/notify`.
* **Fix:** Standardize on one notification method so credentials and chat IDs are managed in a single place.

### Minor Code & Note Cleanups
* **Leftover Note:** `Playlist Exists?` has a copy-pasted note (`"0 = today came from the content plan: update its row"`) from `Planned Topic?`.
* **Deduplication:** In `Mark Topic Used`, deduplicate `sd.seen` using `new Set(...)` before calling `.slice(-400)`.

---

## 2. Architecture & Execution Speed

### Replace the Approval Polling Loop with a Resume Webhook
* **Issue:** `Check Approval` long-polls `http://renderer:3000/approvals/{{ $json.id }}?wait=50`, then loops through `Wait 3 min` for up to 12 hours (`approvalTimeoutHours: 12`). This generates up to ~200+ loop iterations per video, bloating n8n's execution history database and delaying approval responses by up to 3 minutes.
* **Fix:**
  1. Replace `Check Approval` + `Wait 3 min` with a single **Wait** node configured to **On Webhook Call** (with *Limit Wait Time* set to 12 hours).
  2. Pass `{{ $execution.resumeUrl }}` in the `Send for Approval` payload so your renderer/Telegram bot POSTs the button tap (`publish`, `newtopic`, `skip`) directly back to n8n for instant resumption.

### Parallelize Independent Reads
* **Issue:** `Read Topic History` → `Read Content Plan` → `Read YouTube Analytics` run sequentially, as do `Search Hacker News` → `Search dev.to` → `Search Lobsters`.
* **Fix:** Run each independent group in parallel and join them with a **Merge** node.

### Skip Unnecessary News Scraping & LLM Calls
* **News Scraping:** Every `tech` run currently scrapes Hacker News, dev.to, and Lobsters—even when a manual topic/link is provided or today's `Plan` tab row is a non-news pillar (DSA, System Design, AI). Check whether `request` or a non-news `plan` row exists *before* running the three news HTTP nodes.
* **Topic Picking:** When `candidates.length === 1` (e.g., a planned topic or a non-tech manual request), route directly to `Parse Pick & Fetch Article` instead of calling `LLM: Pick Topic` (only call the LLM for tech manual requests that require pillar classification).

---

## 3. Cost Reduction & Maintainability

### Enable Anthropic Prompt Caching
* **Opportunity:** `Build Visual Request` (full component `CATALOG`) and `Build Story Request` (full drawn-world spec) send large, static `system` prompts on every run.
* **Fix:** Add `cache_control: { type: "ephemeral" }` to those system blocks to significantly cut input token costs during retries or back-to-back runs.

### DRY Up Duplicated JavaScript Helpers
* **Issue:** `noThinking()`, `extractJson()`, `cleanScene()`, and `toDate()` are copy-pasted across 6+ Code nodes. Shared `banned` words, `SCENE TYPES`, and `FACT RULES` are also duplicated across all four `Settings: ...` nodes.
* **Fix:**
  * Compute the `thinking` config once per model inside `Config` so downstream nodes simply spread it.
  * Move shared prompt rules (`banned`, `SCENE TYPES`, `FACT RULES`) into `Settings for This Short`.

---

## 4. Reliability & Node-by-Node Smoothness Audit

* **Add an Error Workflow:** Attach an n8n **Error Trigger** workflow that sends a Telegram alert with the failed node name, error message, and execution URL so failures in `LLM: Write Script`, `Render Video (Remotion)`, or `Upload to YouTube` don't die silently.
* **Gate Maintenance Branches to Scheduled Runs Only:** Gate `Build Insights` → `Prepare Stats` / `Check Plan Length` so they only run on `Schedule (daily)`. Manual form submissions, Telegram `/short` commands, and `"New topic"` retries shouldn't re-fetch YouTube Analytics or overwrite the `Stats` tab.
* **Add Retry Protection to `Upload to YouTube`:** Enable `retryOnFail: true` (2–3 tries, 15s wait) so a transient YouTube `503` doesn't drop an already rendered and approved video.
* **Guard the Remotion Retry:** `Render Video (Remotion)` has a 30-minute timeout (`1800000` ms) with `maxTries: 2`. Consider `maxTries: 1` (or returning a fast `400` from the renderer on invalid specs) so a bad visual spec doesn't tie up the worker for an hour.
* **Cap `"New topic"` Recursion:** Pass a `retryCount` (e.g., max `3`) through `Config` between `Mark Topic & Retry` and `Run Again (new topic)` to prevent runaway Claude/Remotion spend.
* **Guard `Upload Captions`:** Skip the multipart POST when `srt.trim()` is empty, and map the caption `name` dynamically instead of hardcoding `'English'` when `captionLanguage` changes.
* **Centralize the `EVERGREEN` List:** Move Tech's `EVERGREEN` array out of `Build Candidates` and into `Settings: Tech` so all four pillars store their built-in topics in the same place.
* **Enable `frameReview: true` in `Config`:** The `Get Review Frames` → `LLM: Frame Review` → `Apply Frame Review` branch is already built. Enabling it (~$0.01/video with Haiku) catches cut-off text or overlapping Remotion elements before Telegram review.

---

## 5. Content Strategy & Algorithm Optimization

### Tighten `targetSeconds` from `82` to `45–55`
* All four `Settings` nodes currently target `82` seconds (despite prompts and playlist descriptions saying *"in under a minute"*).
* Average completion rates drop sharply past 60 seconds. Aim for **45s** for Maps/Tech News and **55s** for DSA/Origins/Business to clear the retention gate more reliably.

### Make the CTA Visual-Only to Protect the Replay Loop
* Spoken CTAs like *"If this clicked, leave a like"* trigger immediate swipes, hurting final-second retention and breaking the seamless loop.
* Remove the spoken CTA from the `outro` prompt, display a visual-only like/follow badge on screen, and end the voiceover directly on the punchline that loops into the hook.

### Drop `#Shorts` from Video Titles
* `Parse Script` currently appends `' #Shorts'` to every title. YouTube classifies vertical videos automatically without it.
* Removing it frees up 8 characters for a sharper, curiosity-driven title (keep `#Shorts` in the description hashtags only).

### Upgrade `Build Insights` Feedback Signals
You are already logging `Duration`, `Theme`, and `Hook score` to Google Sheets. Expand `Build Insights` beyond pillar averages to feed back:
* **Duration vs. % Watched:** Identify whether 50s videos outperform 80s ones.
* **Hook Style Performance:** Track which hook angle (surprising fact vs. sharp question vs. misconception) retains viewers best so `LLM: Write Script` leans into winning patterns.

### Watch for Niche Dilution
* `Config.week` mixes developer tutorials (`tech`) with general trivia (`origins`, `maps`, `business`) on the same channel.
* Because Shorts are cold-seeded to topic clusters, mixing distinct audiences can confuse the algorithm. If views are inconsistent across days, consider splitting Tech and General Trivia onto separate channels using the same workflow.

---

## 6. Quick Implementation Checklist

- [ ] Add a **Merge** node before `Mark Topic Used` / `Telegram: Notify`
- [ ] Replace `Check Approval` + `Wait 3 min` with a **Wait (On Webhook Call)** node
- [ ] Gate Google Sheets nodes on `sheetId` being non-empty
- [ ] Gate `Prepare Stats` and `Check Plan Length` to `Schedule (daily)` runs only
- [ ] Enable `retryOnFail` on `Upload to YouTube`
- [ ] Add a `retryCount` cap to `Mark Topic & Retry`
- [ ] Attach a dedicated n8n **Error Trigger** workflow for Telegram failure alerts
- [ ] Enable `frameReview: true` in `Config`
- [ ] Lower `targetSeconds` to `45–55`, remove spoken outro CTAs, and drop `#Shorts` from titles