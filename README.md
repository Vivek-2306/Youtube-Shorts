# Shorts Factory: free, self-hosted YouTube Shorts pipeline (n8n + Remotion)

**What it does, daily:** searches Hacker News, dev.to and Lobsters (+ evergreen DSA / system design / AI topics) → Claude picks a topic → fetches the article → Claude writes a simple, beginner-friendly scene-by-scene script → **a second Claude pass (Sonnet) fact-checks it against the article** → free TTS voiceover with word timings → Remotion renders a 1080×1920 animated short with captions → **sends you the video on Telegram to approve** → uploads to YouTube (private by default) with a captions track → Telegram message with the link.

```
n8n (schedule) ──► HN / dev.to / Lobsters ──► Claude API (pick + script + fact-check) ──► renderer ──► tts (edge-tts)
                                                                     │  Remotion + Chrome → out.mp4
                 Telegram review (✅ / 🔁 / ❌) ◄─────────────────────┘
                                  YouTube upload + captions ──► Telegram notify
```

Cost: about **$1.20/month (≈₹100)** for one short a day, all of it Claude API usage. Everything else (n8n, voice, rendering, YouTube API) is free and runs on your laptop in Docker.

---

## 0. Prerequisites (Windows laptop)
- Docker Desktop (WSL2 backend). Give it ≥ 6 GB RAM (Settings → Resources).
- A Claude API key (console.anthropic.com → API keys; add ~$5 credit, which lasts many months at this usage).
- A Google account (for the YouTube API) and a Telegram account.

## 1. Claude API key in n8n (do this after step 3)
n8n → Credentials → **New → Header Auth**: Name = `x-api-key`, Value = your API key. Save it as **Anthropic API key**. Then open each of the 3 `LLM:` nodes and select it. (The `anthropic-version` header is already set.)

Models are set in the **Config** node:
- `pickModel` = Haiku 5.5 (cheap topic choice)
- `scriptModel` = Sonnet 5.5 (writes the script, ~$0.02/video). `claude-haiku-5-5` is cheapest; `claude-opus-5-5` is the best writer (~$0.04/video).
- `factModel` = Sonnet 5.5 (checks the script and scores the hooks). `claude-opus-5-5` gives a stricter second opinion.

## 2. Start the stack
In this folder:
```
docker compose up -d --build
```
First build takes ~5–10 min (downloads Chrome for Remotion). Then check:
- http://localhost:3000/health → `{"ok":true}`
- http://localhost:5678 → n8n (create your owner account)

Your channel name, @handle and avatar are read from YouTube on every run (**Get Channel Info** node, using your YouTube credential). `CHANNEL_NAME` / `CHANNEL_HANDLE` in `docker-compose.yml` and `channelName` in the **Config** node are only fallbacks.

### Test the video part alone (no n8n)
```
curl -X POST http://localhost:3000/render -H "Content-Type: application/json" -d '{"script":{"scenes":[
 {"type":"hook","heading":"Redis is single-threaded. So why is it fast?","narration":"Redis is single threaded. So why is it so fast?"},
 {"type":"bullets","heading":"Three reasons","bullets":["Everything lives in memory","I/O multiplexing","No lock contention"],"narration":"It keeps data in memory, uses I O multiplexing, and avoids lock contention."},
 {"type":"outro","heading":"Follow for more","narration":"Follow for more developer shorts."}]}}'
```
Response contains `videoPath`, e.g. `/files/jobs/ab12cd/out.mp4` → open `http://localhost:3000` + that path. The file is also in `./data/jobs/<id>/out.mp4`. First render is slower (it bundles the project).

Optional audio: drop a royalty-free track at `data/music/bg.mp3` (it dips under the voice and fades out automatically), and run `./scripts/make-sfx.sh` once to build the sound effects in `data/sfx/` (see *Sound, voice and music*). Missing files are simply skipped.

Other formats: add `"format": "1:1"` or `"16:9"` next to `"script"` in the request (default `9:16`, or set `FORMAT` in `docker-compose.yml` / `format` in the **Config** node).

## 3. Import the workflows
n8n → Workflows → **⋮ / Import from file**, twice:
- `workflows/shorts-factory.json` (main pipeline)
- `workflows/error-alert.json` (sends you a Telegram message when any run fails). In it, select your Telegram credential and paste your chat id. Then open the **main** workflow → ⋯ → **Settings → Error workflow** → choose *Shorts Factory: Error Alert* → Save.

Open the **Config** node and set: the three models (defaults are fine), `privacy`, and optionally `format` and the fallback `channelName`. Select your YouTube credential in **Get Channel Info** as well as in **Upload to YouTube**.

## 4. Credentials

### Telegram (notifications)
1. Telegram → @BotFather → `/newbot` → copy the token.
2. Send any message to your new bot, then open `https://api.telegram.org/bot<TOKEN>/getUpdates` and copy `message.chat.id`.
3. n8n: Credentials → Telegram API → paste token. In the **Telegram: Notify** node select it and paste the chat id.
4. For the review step: copy `.env.example` to `.env` (next to `docker-compose.yml`), put the same token and chat id in it, then `docker compose up -d renderer`. `.env` is git-ignored, so keep secrets there and nowhere else.

### Google Sheets (topic history, optional but recommended)
1. Google Cloud Console (same project as YouTube) → **APIs & Services → Library → Google Sheets API → Enable**.
2. Create a new Google Sheet (any name). Optional header row in row 1: `Date | Topic key | Title | Category | Source | Decision | Video URL | Video ID | Duration s | Hook | Hook score /30 | Fact-check fixes | Question | Theme`. Rows go on the first tab.
3. Copy its ID from the URL: `docs.google.com/spreadsheets/d/`**`<THIS PART>`**`/edit` → paste into `sheetId` in the **Config** node.
4. n8n: Credentials → **Google Sheets OAuth2 API** → same Client ID/Secret as YouTube → *Sign in with Google*. Select it in **Read Topic History** and **Log to Sheet**.

Every run then adds one row (published, skipped, or new topic), and topics already in column B are never picked again, even on manual runs. Without a sheet both nodes fail harmlessly and the run continues.

### YouTube (upload)
1. https://console.cloud.google.com → new project → **APIs & Services → Library → YouTube Data API v3 → Enable**.
2. **OAuth consent screen**: External, add yourself as a test user, then **Publish app → "In production"**. (If you stay in "Testing", the login token expires every 7 days and the workflow silently breaks. For a personal app the "unverified" warning is fine.)
3. **Credentials → Create OAuth client ID → Web application**, redirect URI: `http://localhost:5678/rest/oauth2-credential/callback`
4. n8n: Credentials → **YouTube OAuth2 API** → paste Client ID/Secret → *Sign in with Google* → choose the channel's account.
5. Select that credential in the **Upload to YouTube** node.

## 5. Run it
Click **Execute workflow** (the manual trigger). Expect 2–5 minutes (mostly the render). Watch node by node. When it works, **toggle the workflow to Active** so the daily schedule (9:00 IST) runs. n8n only keeps the "already used topics" list for *active* runs, so manual tests may repeat topics.

---

## Review before upload (Telegram)
After rendering, the bot sends you the video with three buttons:
- **✅ Publish**: uploads it (with captions), then you get the usual link message.
- **🔁 New topic**: drops this topic for good and starts a fresh run on a different one.
- **❌ Skip**: nothing is uploaded; the topic is marked as used.

The message updates the moment you tap. n8n checks for your answer every ~3 minutes, so the upload starts within a few minutes. No answer within `approvalTimeoutHours` (default 12) → `approvalTimeoutAction` (default `skip`). Set `approval: false` in **Config** to upload without asking. It works without a public URL: the renderer polls Telegram, so don't set a webhook on this bot. *New topic* starts the saved workflow, so save the workflow first; it's meant for the active (scheduled) workflow.

## Make a Short on any topic (from Telegram)
Message your bot:
- `/short Consistent hashing`: starts right away.
- `/short Database indexing | why a search on 10M rows takes seconds`: the text after `|` is the use case the video is built around.
- `/short https://example.com/article`: the video is based on that page (it is fetched and fact-checked against it).
- Any plain message (no `/short`): the bot asks **🎬 Make it / ✖ Cancel** first, so a stray message never makes a video.
- `/help`: shows these examples.

The bot replies "On it", and about 5 minutes later the video arrives for review like the daily one. Claude puts it in the right pillar (colours, hashtags, playlist). On a requested video, **🔁** makes a fresh version of the same topic instead of switching topics. Requests don't use up the day's plan row, and the 9:00 run still happens.

How it works: the renderer already polls the bot for your button taps, so it also reads your messages (only from `TELEGRAM_CHAT_ID`, others are ignored) and calls the workflow's **Telegram request** webhook. The workflow must be **Active** (the bot tells you if it isn't). At most `MAX_REQUESTS_PER_DAY` (default 5, in `docker-compose.yml`) requests in 24 hours, to stay under YouTube's daily upload limit.

## Content plan (what goes out each day)
`content-plan.csv` is made for the **all-in-one workflow**: 4 rows a day from 22 Dec, fully planned until 28 Feb 2027 (2 tech + 2 stories a day, see *All content types in one workflow*), then partly planned until 8 Apr; the refill fills the rest. Tech topics build from basic to advanced within each pillar, and each row has the use case or angle the video is built around. Story topics that are also in `channels/*.json` use the Wikipedia article given there (and, for maps, the verified size facts).

Setup (needs the Google Sheet from step 4):
1. Open your sheet → **File → Import → Upload** → `content-plan.csv` → *Import location*: **Insert new sheet(s)** → Import.
2. Rename the new tab to **Plan** (double-click the tab name). Keep your history tab as the **first** tab.

How the workflow uses it, every morning at 9:00:
- Today's row with an empty *Status* is used: its topic and use case go straight to the script writer.
- If a day was missed (laptop off), the oldest open row from the past is used next, so no topic is lost.
- *News* rows pick the best technical story of the day from the feeds.
- No open row for today (or no Plan tab) → the topic is picked automatically, as before. Built-in topics that the plan already covers are skipped.
- After you tap ✅ / ❌ / 🔁, *Status* and *Video* are filled in on that row. Tapping 🔁 New topic on a planned day replaces it with an automatically picked topic.

Edit freely: change topics or use cases, add rows (format `YYYY-MM-DD` for dates; pillar = DSA, System design, AI or News), or clear a *Status* cell to run that row again.

## Hooks, descriptions and the comment question
- **Hook scoring:** the script model writes 3 opening lines (a surprising fact, a sharp question, a relatable problem). The fact-check model corrects them and scores each one 1–10 on *stop* (would you stop scrolling?), *clear*, *payoff* (does the video deliver?) and *true*. The best stop + clear + payoff score among hooks rated true ≥ 8 opens the video. The chosen hook and its score are shown in the Telegram review and saved in the sheet.
- **Description:** summary → a question for viewers → source link → subscribe line → hashtags. `#Shorts`, the topic and the pillar come first because YouTube shows the first three above the title. The title itself has no `#Shorts`: YouTube recognises vertical videos on its own.
- **Ending:** the narrator never asks for a like. A like button appears on screen, is pressed, and stays below the next-story card while the last line loops back to the hook.
- **Comment to pin:** YouTube doesn't allow comments on private videos, so the bot can't post it at upload. The final Telegram message gives you the question: paste it as a comment and pin it when you make the video public.

## Growth: stats, release time, playlists, plan refill
**One-time setup**
1. Google Cloud console → **APIs & Services → Library → YouTube Analytics API → Enable** (same project as the YouTube Data API).
2. n8n → Credentials → your **YouTube account** → turn on **Custom Scopes** → in *Enabled Scopes* keep the text that's there and add a space plus `https://www.googleapis.com/auth/yt-analytics.readonly` → Save → **Reconnect** (sign in again).
3. In your Google Sheet add an empty tab named **Stats**.

**What runs every morning (before the topic is picked)**
- **Read YouTube Analytics → Build Insights:** views, average % watched, likes, comments and subscribers per video, matched to your history sheet. All of it is written to the **Stats** tab (overwritten each run, newest first). Once at least 4 videos are 3+ days old with 30+ views, the topic picker gets a short "what worked by pillar" note and the script writer gets your strongest and weakest hooks, so new hooks move toward what kept people watching. Turn it off with `learnFromStats: false`; change the bar with `statsMinViews`.
- **Check Plan Length → LLM: Plan Topics → Append to Plan:** when the Plan tab has fewer than 7 open days left, Claude plans the next 14 days in the same weekly rhythm, skipping everything already covered, and Telegram shows you the new rows. Edit or delete them in the sheet. A day whose suggestion repeated an old topic is left out (that day is picked automatically). About ₹1 per refill. Setting: `planRefill: { whenLeft: 7, days: 14 }`, `null` = off.

**After the upload**
- **Release time:** with `privacy: 'public'`, the video is uploaded private with a release time of `publishHour` (default 18 = 6 PM IST), so you get the whole day to approve. If that hour is less than 20 minutes away or has passed, it goes public right away. While your API project is unaudited (videos stay private, see below), Telegram instead tells you the best time to make it public yourself. `publishHour: null` = off.
- **Playlists:** each video is added to its pillar's playlist (`playlists` in Config). A playlist is created the first time a pillar has a video. Rename one in YouTube and in Config together, or the workflow creates a new one. `playlists: {}` = off.
- The Telegram message shows the release time and the playlist, or what failed. None of these steps can stop an upload.

Quota per video: upload 1,600 + captions 400 + playlist 51 (+50 once per new playlist) + release time 50 ≈ 2,100 of 10,000/day.

## Captions
The renderer writes `captions.srt` from the narration's word timings (same timing as the on-screen captions, with punctuation). **Upload Captions** adds it to the video as an English track. This helps search and accessibility. If it fails (e.g. old credential without the `youtube.force-ssl` scope: reconnect the YouTube credential), the video is still uploaded and the Telegram message says why. Costs 400 quota units per video.

## Important limits & gotchas
- **Uploads start private.** YouTube forces videos uploaded by *unverified* API projects to private. So the flow is: it uploads, Telegram pings you, you open YouTube Studio on your phone, glance at it, then set Public (or schedule). This doubles as your quality-control step. Getting auto-public needs a YouTube API compliance audit. Config `privacy: 'public'` only works once that is approved.
- **API quota:** default 10,000 units/day, one video costs about 2,100 (upload 1,600, captions 400, playlist ~50, release time 50) → max ~4 uploads/day. Plenty for 1–3.
- **Policy:** YouTube demonetizes mass-produced / repetitive content. Keep scripts varied, check facts on the first videos, and turn on the "altered or synthetic content" disclosure in Studio if it applies.
- **Voice:** `edge-tts` is free but uses an unofficial Microsoft endpoint, so it can break or get rate-limited. If so, swap in Piper (local, offline) or a paid TTS. Only `tts/app.py` needs changing (keep the same JSON output). Indian English voice: set `VOICE=en-IN-PrabhatNeural`.
- **Facts:** News topics are grounded on the fetched article text and fact-checked; evergreen ones rely on model knowledge, so review those before making them public.
- **Instagram** is not included. Reels need an Instagram Business account + Graph API and a public video URL. Add it as a second branch later, or post manually from the same MP4 in `data/jobs/`.
- **Imported node complains about a parameter?** n8n node fields change between versions. Just re-select the field in the UI (most likely the YouTube node's *Options*).
- **Disk:** each video ≈ 5–15 MB in `data/jobs/`. Folders older than `JOB_TTL_DAYS` (default 7, in `docker-compose.yml`) are deleted automatically; one still waiting for your review is never deleted. Copy anything you want to keep.

## Customizing
- Visual style: design tokens (colours, type sizes, motion) in `renderer/src/theme.ts`; safe areas per format in `renderer/src/layout.ts`; one component per scene type in `renderer/src/scenes/Scenes.tsx`. Preview live with sample data for every scene type: `cd renderer && npm i && npm run studio` (compositions `Short`, `Square`, `Wide`).
- Colour themes: every video gets a random colour theme (never the same one twice in a row) from `renderer/src/themes.json`: Midnight Blue, Aurora Green, Ember Orange, Royal Violet, Sakura Pink, Deep Ocean, Neon Lime, Graphite Gold. Only colours change; fonts, sizes, layout and motion stay identical. Pick one fixed theme with `theme` in **Config** (or `THEME` in `docker-compose.yml`); `'category'` brings back the old look (one background, accent by pillar). Add your own theme by adding an entry to `themes.json` (dark backgrounds only: all text is white). `ACCENT=#38bdf8` forces one accent colour on every theme.
- Voice speed: `TTS_RATE` in `docker-compose.yml` (e.g. `+0%`, `+8%`); voice: `VOICE`.
- Channel voice: `style` in the **Config** node: `persona` (who the narrator sounds like), `rules` (how they talk) and `banned` (phrases never to say; the fact-checker also rewrites any that slip through).
- Audience level: the *SIMPLICITY RULES* block in the **Parse Pick & Fetch Article** prompt. Retention rules (open loop, mid-video re-hook, one "aha" scene, loop ending): the `retention` text in the same node.
- Topics/pillars & evergreen list: **Build Candidates** node. Script style/rules: **Parse Pick & Fetch Article** node (the system prompt).
- Add sources (RSS, GitHub releases): copy a `Search …` node (set *On Error → Continue*), chain it before **Build Candidates**, and read it there like the dev.to/Lobsters blocks. If a node returns many items, enable *Execute Once* on the next HTTP node.
- Run more than once a day: change the Schedule node.

## Folder layout
```
docker-compose.yml     n8n + tts + renderer
tts/                   FastAPI + edge-tts (mp3 + word timestamps)
renderer/              Remotion project + Express render API
workflows/             n8n workflow JSON (import this)
scripts/make-sfx.sh    builds the sound effects (data/sfx) with ffmpeg
content-plan.csv       4-week topic calendar to import as the "Plan" tab of your Google Sheet
data/                  shared volume: rendered videos + captions (jobs/), approvals.json, optional music/ (bg.mp3 or one folder per pillar), sfx/, pronounce.json
.env                   Telegram token + chat id for the review step (copy from .env.example)
```

## Video design
Each video is 60–70 seconds (hard cap 75s), 7–9 scenes following a story arc: **hook → use case → problem → solution → how it works (shown visually, on the same example) → takeaways → outro**. The script model chooses, per scene, the visual that fits:

| Scene type | What viewers see |
|---|---|
| `hook` | 3D animated illustration picked from the topic, headline readable on frame 0, key words slam in as they are spoken |
| `text` | Callout card with an analogy, key words highlighted |
| `bullets` | Numbered cards that appear as each is spoken |
| `stat` | Animated counter (+ progress bar for percentages); only numbers from the source |
| `compare` | A vs B columns |
| `steps` | Numbered timeline that fills as the narrator moves along |
| `flow` | Boxes-and-arrows diagram with a data packet travelling the arrows |
| `code` | Syntax-highlighted code that types itself, then spotlights the key line |
| `terminal` | Command typed out, then its output |
| `takeaway` | 2–3 checklist points |
| `outro` | Channel avatar/name, subscribe animation, "up next" teaser |

Visual items appear when the narrator says their key word (word timings from the TTS). Captions are grouped by phrase with the spoken word highlighted; a progress bar and your channel badge stay at the top. Layouts keep clear of the YouTube Shorts UI.

## Animated visuals (algorithms and systems that actually move)
After the fact-check, **LLM: Visual Plan** (Sonnet 5.5, ~$0.03/video) looks for up to `visualMax` scenes (Config, default 5, anime scenes included) that walk through *how* something works. It picks an animation from the renderer's catalog and fills in its inputs: the array, the target, the services and the request path. **Code computes every animation step** (renderer/src/visual/sims.ts), so the animation is correct by construction and always matches the numbers the narrator says. Each step is pinned to a phrase from the narration, by name ("on *gets a 429*, jump to the first `reject` step"), and lands on that word in the real voice-over. If the last cue comes right at the end of the scene, the animation holds on it rather than rushing through the remaining steps.

| Component | Shows |
|---|---|
| `algo.binarySearch`, `algo.linearSearch` | Pointers move, halves fade out, "checks" counter |
| `algo.twoPointers`, `algo.slidingWindow` | Pair sums / a window sliding with its running sum |
| `algo.bigO` | Growth curves drawn on a chart |
| `ds.hashMap`, `ds.stack`, `ds.queue`, `ds.heapTopK` | Keys hashed into buckets; push/pop; enqueue/dequeue; a min-heap keeping the top K |
| `algo.graphSearch` | BFS level by level (queue) or DFS (stack), visit order numbered |
| `sys.architecture` | Any system diagram (client, CDN, gateway, load balancer, service, cache, DB, replica, queue, worker...) with requests travelling the links, cache hit/miss, a server going down, replication |
| `sys.rateLimiter`, `sys.dbIndex` | Token bucket with 200/429; full table scan vs B-tree index lookup |
| `ai.tokenizer`, `ai.embeddings` | Text split into tokens with IDs; words as points that cluster by meaning, a query and its nearest neighbours |
| `ai.contextWindow`, `ai.temperature` | Tokens sliding through a fixed window (old ones forgotten); next-word odds flattening as temperature rises |
| `ai.neuralNet` | Signal flowing layer by layer to the winning output |
| `prog.codeTrace` | Short JS/Python code run line by line: highlighted line, variables, output (a safe built-in interpreter, no eval) |
| `prog.callStack`, `prog.eventLoop` | Recursive calls stacking and returning; sync code, microtasks and timers in their real order |
| `story.journey` | The use case: something travelling between real-world places (an order from shop to warehouse to home) |

- Turn off with `visualMode: 'off'` in Config. If the plan fails or a visual is invalid, that scene simply keeps its normal layout, so a video is never lost.
- The Telegram review message lists the animated scenes (🎞).
- Preview every component in portrait and landscape: `cd renderer && npm run studio`, then compositions **VisualsShort** and **VisualsWide** (sample data in `src/fixtures/visuals.ts`).
- New component: add a simulator to `sims.ts` (or `sims2.ts`), a validator and catalog entry to `spec.ts`, and a component to `registry.tsx`. Then paste the new `catalogText()` into the **Build Visual Request** node (the renderer re-validates everything anyway).

## Sound, voice and music
- **Sound effects** are made from pure maths by `./scripts/make-sfx.sh` (needs ffmpeg; no downloads, no licences) into `data/sfx/`: whoosh (scene change), pop (something added), tick (a step), chime (found / done), buzz (miss / rejected). Animated scenes play the matching sound on each step, quietly; ticks are thinned so a fast code trace doesn't rattle. Delete `data/sfx` to turn them off.
- **Pronunciation**: the voice reads *engine x*, *sequel*, *jason*, *O of log n*…, while captions, the .srt and the animation cues keep *nginx*, *SQL*, *JSON*, *O(log n)*. Built-in list in `renderer/pronounce.js`; add your own in `data/pronounce.json`, e.g. `{"Kubernetes": "koo-ber-net-eez"}` (restart the renderer).
- **Music per pillar**: put tracks in `data/music/dsa/`, `data/music/system/`, `data/music/ai/`, `data/music/news/` (one is picked at random); a script can also ask for a `mood` folder. Otherwise `data/music/bg.mp3`, otherwise no music.
- Between scenes the background glides sideways with two dot layers at different depths (parallax), on top of the light sweep and whoosh.

## Illustrations and like prompts

- `renderer/src/components/Illustrations.tsx` has 16 animated drawings (server, database, lock, AI chip, rocket...) in the video's theme colours, on a CSS 3D stage. The hook and `text` scenes pick one from keywords in the heading and narration (`WORDS` in that file; add words there).
- The takeaway scene ends with "Did it click? Leave a like". In the outro the Like button is pressed as the voice says "like", then Subscribe.

## Quality checks (every render)
- **Before rendering**: animations the renderer had to drop, animation cues whose words the voice never says, pronunciation fixes that couldn't be lined up, long headings, length outside 25–75 s.
- **After rendering**: loudness is measured and normalised to **-14 LUFS** (YouTube's level; edge-tts alone comes out around -20), long silences are flagged, and still frames are grabbed at every scene (two per animation).
- The Telegram review shows `🔎 Checks: all good · -14 LUFS` (or the warnings), and the frames arrive as an album under the video, so you can check the visuals without playing it. Saved in `data/jobs/<id>/qc.json` and `qc-NN.jpg`.
- **Claude frame review** (on by default; `frameReview: false` in Config turns it off, and it needs approval on): **LLM: Frame Review** (Haiku 5.5, ~$0.01 / ₹1 per video) looks at the frames and lists visible problems (cut-off text, overlaps, empty frames) in the review message (`👁`). Give that node the *Anthropic API key* credential.
- Renderer settings (docker-compose.yml, then `docker compose up -d renderer`): `QC=off` skips the checks, `LOUDNESS_TARGET=-14` (or `off`), `APPROVAL_FRAMES=off` stops the album.

## What the fact-check step does
After the script is written, **LLM: Fact-check** compares every claim with the fetched article (or, for evergreen topics, removes anything it isn't sure about: numbers, versions, benchmarks). **Apply Fact-check** swaps in the corrected scenes (if the result is malformed it keeps the original) and the Telegram message tells you what was fixed. No checker is perfect, so still skim new videos in Studio before making them public.

## Retries
LLM calls retry 4 times, 15 s apart (rides out "overloaded" errors). Render, download, Google Sheets, YouTube lookups, feeds and Telegram retry 2–3 times. The YouTube upload does not retry, to avoid duplicate uploads.

## Cost (Claude API, 1 short/day)
About 13,000 input + 4,000 output tokens per video across 4 calls (articles are now up to 12,000 characters of clean text). Haiku 5.5 pick + Sonnet 5.5 script, fact-check and visual plan ≈ $0.06/video ≈ **$1.80/month** (+$0.30/month with `frameReview` on). Opus 5.5 for the script adds ~$0.60/month. Prices change: check platform.claude.com/docs/en/about-claude/pricing. Set a monthly spend limit in the Anthropic console as a safety net.

## Keys
Keep keys in n8n credentials and `.env` (both stay on your machine). Never paste them into this README: it is pushed to GitHub. A local, git-ignored copy can live in `SECRETS.local.md`.

## All content types in one workflow (one channel)

`workflows/all-in-one.json` makes tech, origins, maps and business Shorts for **one** YouTube channel. Use it instead of `shorts-factory.json`, not next to it: both use the Telegram address `shorts-topic`, so only one can be active.

**Make a Short on your own topic:** select **Run manually** → *Execute workflow*. A form opens:

| Field | What to enter |
|---|---|
| Topic | Anything, e.g. `Who invented the zipper?`. Empty = automatic topic |
| Content type | *Auto* (Claude decides), Tech, Origins, Maps or Business story |
| Angle | Optional: what the video should focus on |
| Link | Optional: the script then uses only facts from that page |

While the workflow is active, the same form is at `http://localhost:5678/form/make-a-short`. It has no password, like the rest of port 5678 anyone on your network can open it. `/short <topic>` in Telegram works too, for every content type.

- **4 videos a day:** `slots` in **Config** sets when each video goes public and what it is. Default: tech at 9:00 and 18:00 IST, stories at 13:00 and 21:00 (they take turns between origins, business and maps, so each day has two different ones). The **Schedule** trigger starts each video `makeHoursBefore` (2) hours earlier, so you have time to approve it in Telegram. If you change a publish hour, change the Schedule hours too.
- **Plan rows:** a run uses an open row of its own type for today; the second tech video of the day takes the second tech row, so it never repeats the one still waiting for your approval. Without a row, the type's built-in topics are used (pillars: DSA, System design, AI, News, Origins, Maps, Business Story).
- **Plan refill:** when a slot in the next 7 days has no row, Claude fills every free slot of the next 14 days. Tech slots take turns through `techRotation` in **Config**. `publishHour` in **Config** is only for your own topics (form or Telegram).
- **Settings per type:** the four **Settings: ...** nodes hold colours, narrator, style, topics and prompts. For one narrator or one theme everywhere, fill in `voice` / `theme` in **Config**.
- **Video length:** `targetSeconds` in each **Settings: ...** node (default 82, allowed 30-160). Word count, scene count and the length limits follow from it. It is a target: expect roughly ±10 seconds. The length warning in Telegram follows it after `docker compose up -d --build renderer`. The separate workflows (`shorts-factory.json`, `channel-*.json`) keep their fixed lengths.
- **Facts:** origins, maps and business topics are written from Wikipedia. When no matching article is found, the script relies on what Claude knows, so check those more carefully.
- **Rebuild** after changing `shorts-factory.json` or `channels/*.json`: `node --experimental-strip-types scripts/build-all-in-one.mjs`, then import again.

## More channels (one workflow per channel)

| Channel | Workflow to import | Settings and topics |
|---|---|---|
| First Ever Thing (origins of everyday things) | `workflows/channel-origins.json` | `channels/origins.json` |
| Map Sized Up (true-size maps) | `workflows/channel-maps.json` | `channels/maps.json` |
| Scrap To Fortune (business stories) | `workflows/channel-business.json` | `channels/business.json` |

Each has its own voice, colours, story structure, topic list, schedule, playlist and YouTube login. Scripts are written from, and fact-checked against, the topic's Wikipedia article. The tech channel (`workflows/shorts-factory.json`) is separate; the generator uses it as its base.

**Set up a channel**
1. Once: `docker compose up -d --build renderer` (adds the map, evolution, bar and 3D cartoon visuals).
2. YouTube: create the channel. n8n → Credentials → **YouTube OAuth2 API** → same Client ID/Secret as before → sign in and **choose the new channel**. Name it like the workflow expects, e.g. `YouTube - First Ever Thing`.
3. n8n → Import the channel's workflow. Select that YouTube credential in all 8 YouTube nodes: Get Channel Info, Read YouTube Analytics, Upload to YouTube, Upload Captions, Schedule Publish, Find Playlists, Create Playlist, Add to Playlist. Select the Anthropic, Google Sheets and Telegram credentials too, and set your chat id in **Telegram: Notify**.
4. Make a **new Google Sheet for this channel** (never share one between channels) and paste its ID in **Config → sheetId**. The sheet is what stops topics repeating on manual runs.
5. Settings → Error workflow → *Shorts Factory: Error Alert*. Run it once by hand, check the video in Telegram, then activate it.

`/short <topic>` in Telegram still goes to the tech channel only.

**Change or add a channel:** edit or copy a file in `channels/`, run `node --experimental-strip-types scripts/build-channels.mjs`, and import the result again. Changes made inside n8n are not written back to `channels/`. A new channel also needs its category in `CATEGORIES` (`renderer/server.js`) and `renderer/src/theme.ts`.

**3D cartoon scenes:** the origins and business channels use `toon.scene`: animated 3D people in a place (camp, village, prison, workshop, shop, office, classroom, bathroom), acting in time with the voice. Claude picks the place, people, objects and actions. The lists are in `renderer/src/visual/toon/cast.ts`, the sets and objects in `stage.tsx`. To switch it off, remove `toon.scene` from `components` in the channel file and rebuild. A Short with 3D scenes takes about 3 minutes to render on 10 CPU cores. Characters: KayKit Adventurers by Kay Lousberg (CC0, no credit needed).

**Anime scenes (tech channel):** `anime.scene` shows 3D anime characters that blink, change expression and lip-sync to the voice. They act out the hook, the problem and the payoff; the algorithm and system animations still do the explaining. In **Config**: `animeScenes: 4` (0 = off) and `visualMax: 5` (all animated scenes together). A Short with 4 anime scenes takes about 6 minutes to render on 10 CPU cores. The lists of people, places and actions are in `renderer/src/visual/anime/cast.ts`, body language in `pose.ts`, places in `sets.tsx`. Characters: VRoid sample models by pixiv (CC0, see `renderer/public/anime/LICENSE.txt`). To use your own character, export a VRM 0.x file from VRoid Studio (free), put it in `renderer/public/anime/` and point to it in `CAST` in `AnimeScene.tsx`.

**Maps:** shapes come from Natural Earth. Countries with disputed borders (India, Pakistan, China, Israel, Ukraine and others, see `BLOCKED` in `scripts/build-country-shapes.mjs`) are left out on purpose: this data does not match India's official boundary. To use India, add a shape that follows the Survey of India map.

### Story videos (one continuous drawn world)

**Automatic (default for every channel).** After the script and the animations are ready, **LLM: Story Plan** (Sonnet 5.5, roughly $0.03-0.04 per video) directs the script as one drawn story: 2-4 places, up to 5 people, and what appears, changes or travels on which spoken word. The renderer draws the plan.

- Config: `videoStyle: 'story' | 'slides'`, `storyModel`. In story mode the 3D anime/cartoon scenes are not used.
- Views: a place with people and objects, the wide shot with things travelling, a notebook page (flow, timeline, comparison, number, share, bars, parts, list, code), the scene's own computed animation (maps, algorithms), recap cards, ending.
- Objects are emoji (sharp at any size, `public/fonts/NotoEmojiColor.ttf`, open licence) or ten drawn ones (server, database, browser, ...).
- The plan is checked in `renderer/src/story/auto/spec.ts`: unknown items are dropped, on-screen text with a number that is not in the fact-checked script is removed, and a scene without a usable view is made from the script. If the whole plan is unusable the video is made of slides, and the Telegram preview says why. The `/render` answer has `style` and `storyNotes`.
- Try one without n8n: `curl -XPOST localhost:3000/render -H 'content-type: application/json' --data @renderer/src/story/samples/auto-origins-popsicle.json` (also `auto-tech-index`, `auto-business-bubble-wrap`, `auto-maps-time-zones`).
- Changed `spec.ts`? Rebuild the renderer (`docker compose up -d --build renderer`), run `build-story-nodes.mjs`, `build-channels.mjs` and `build-all-in-one.mjs` in `scripts/` (each with `node --experimental-strip-types`), then import the workflow again.

**Hand-made.** `script.story` in a `/render` request switches from slides to a directed story from `renderer/src/story`. Each story has its script, with the channel's voice and name, in `renderer/src/story/samples/<story>.json`.

| story | channel | topic |
|---|---|---|
| `offline-message` | tech | where a WhatsApp message waits when the phone is off |
| `weak-glue` | business | the failed glue behind the Post-it Note |
| `map-lie` | maps | Greenland or DR Congo: which is bigger |
| `microwave` | origins | the melted snack behind the microwave oven |

- `kit.tsx`: people, objects, stamps, cue timing. `stage.tsx`: camera, notebook page, labels, hook title, ending. `world.tsx`: the evening town, rooms (`House`) and the daylight hillside (`Terraces`).
- One file per story: `cues()` lists which spoken phrase starts what, `sounds()` the sound effects. Add new ones to `index.ts`; `scenes` must equal the script's scene count, otherwise the video falls back to slides.
- Render: `curl -XPOST localhost:3000/render -H 'content-type: application/json' --data @renderer/src/story/samples/weak-glue.json`
- 9:16 only. The narration and the direction belong together: changing a line means checking the phrases in `cues()`.

