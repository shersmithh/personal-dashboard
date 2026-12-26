# Nexus

A single-owner personal workspace. Use Node 24. A React and TypeScript client built with Vite talks to one Express process that owns SQLite, the alert scheduler and provider calls. This keeps installation small and allows the scheduler to run independently of browser tabs. The stylesheet, Lucide icons, locally bundled DM Sans and procedurally drawn landscape work offline after installation.

## Run

From the repository root run `npm ci`, `npm run build`, then `npm start`. The server listens on loopback port 3000. Rebuild after client edits and restart after server or environment changes. Use `npm ci --cache /tmp/aster-cache` if the default npm cache is read-only.

### Install on iPhone

Open the HTTPS address directly in Safari, choose Share → Add to Home Screen, enable Open as Web App if offered and tap Add. Launch Nexus from the new icon while online, then check Settings → Workspace data for **Ready offline**. Test a cold launch in airplane mode before relying on it. Codex preview access can require signing in again. A stable HTTPS origin is preferable for long-term use.

Without a configured server password, Nexus starts empty and uses IndexedDB in this device’s browser profile. Anyone with access to that profile can open the workspace. The Home Screen app and Safari can have separate storage. Use Settings → Backup workspace and Restore JSON to transfer data. Export previous demo is available in the original browser if it has older saved sample data. Restore replaces the current workspace. Clearing site data, removing the app or storage eviction can remove records. Back up regularly to Files.

The service worker caches the built interface, icons and fonts. It checks for updates online and applies new assets on the next launch or refresh. API responses stay out of the cache. Live AI, server rules and integrations require the server workspace. Device data does not automatically sync to it. After configuring the server, use the profile menu to check for the server workspace.

### Private workspace

1. Set `ASTER_PASSWORD` to a unique random password of at least 12 characters in the server environment or a private, ignored `.env` file beside package.json. Use a secret manager when hosting. Never set credentials in Vite client variables.
2. Restart the server and sign in. The private workspace starts empty. Sessions last up to twelve hours and expire on restart. Use Settings to change your name, currency, theme and navigation.
3. Use a persistent, access-restricted disk. The default database is `private/aster.db`. Set `DATA_DIR` to change its directory. Set `TZ` to your local IANA time zone for scheduled actions. Match the browser timezone. `HOST` and `PORT` override the listener. For remote use provide an authenticated HTTPS reverse proxy and set `SECURE_COOKIE=true`. Keep the database and environment file outside dist.
4. Keep one server process running for alerts. Every 30 seconds it checks eligible records including bills, subscriptions, reminders, habits and enabled rules. The default alert time is 08:00. SQLite deduplicates daily runs per record. Alerts appear in the bell and automation history. The server catches up during the current day. Offline days are skipped. Monthly recurrences skip dates missing from a month. Disabling notifications pauses scheduled actions, including AI rules.

### Storage and recovery

SQLite stores one versioned workspace containing records, chat and preferences, plus a separate alerts table. An older tab receives a conflict instead of overwriting newer changes. Reload to see the latest saved state. Attachments are embedded in private records, up to 3 MB each. The JSON request limit is 40 MB for the entire workspace. Device storage depends on the browser quota. There is no application-level encryption at rest. Use encrypted storage.

Settings exports records, files, chat and preferences as plaintext JSON. Protect exports like the original data. Restore only a trusted export as it can enable scheduled actions and provider permissions. To preserve alerts too, stop the process and back up the database file. Stop the server before replacing it with a backup. Module resets include shared record types. Clear conversation and erase workspace separately from any external provider's data retention. Local deletion does not remove existing backups or provider logs.

## Workflows

- Use the profile menu for sign-out. Ctrl or Cmd with K opens search, J opens the assistant, and / opens quick create. Customize changes overview order, width and visibility. Settings supports generic custom record categories.
- Finance uses account opening balances plus income and expenses, assets and investments less debt. Enter positive amounts and exact account names. Use unique names. Match budget and expense categories. Use one currency. Currency settings change presentation only. Watchlists and investment values use manual prices or valuations. Finance imports CSV with headers `kind,title,date,amount` and optional `category,account`. Dates use YYYY-MM-DD. Example row is `Expense,Lunch,2026-06-12,15,Dining,Checking`. Import appends rows. Export respects active filters.
- Productivity offers list, board and focus views. Select a task date to open Calendar. Editing the deadline in either section updates the same task. Edit a task's status to move it between columns. Log the timer to save minutes. Calendar shows events, deadlines, bills and other scheduled records. Recurring tasks share details and track completions by day. Habit days use 0 for Sunday through 6 for Saturday. Choose Daily plus a weekday list for custom schedules.
- Goals use amount and target. Notes supports Markdown, folders, tags, checklists, pinned entries and attachments. Earlier library entries remain editable in Notes. Find birthdays in Calendar, travel in Productivity and wishlists in Finance.
- Analytics aggregates a selected metric by record date and compares the prior equal-length period. Chart points expose values on hover. Task counts use due dates, not an audit of completion times. Goal and skill values reflect current edits. The app does not infer causality.

## Optional services

Set only the credentials you intend to use, restart and open Integrations. A configured variable indicates presence only. Test the service with a request. The project includes no credentials.

| Service | Server variables | Access |
| --- | --- | --- |
| OpenAI | OPENAI_API_KEY | Chat completions |
| Anthropic | ANTHROPIC_API_KEY | Messages |
| Gemini | GEMINI_API_KEY | OpenAI-compatible chat |
| Ollama | OLLAMA_URL | Trusted server base URL without trailing slash, typically http://127.0.0.1:11434 |
| Google Calendar | GOOGLE_CALENDAR_TOKEN | OAuth access token with calendar.events.readonly |
| Outlook | OUTLOOK_TOKEN | Microsoft Graph delegated Calendars.Read |
| Plaid | PLAID_CLIENT_ID, PLAID_SECRET, PLAID_ACCESS_TOKEN | Production credentials for an authorized item, accounts read |

Select an AI provider, enter a compatible model ID and save AI settings. Explicitly enable each permitted record type. Questions, memory and the last eight chat messages accompany authorized records. Text context is capped at 60,000 record characters. File contents are excluded. For optional semantic retrieval use Ollama, install an embedding model, set its ID and enable semantic retrieval. This ranks the first 200 authorized records and returns up to 20. Disable access or clear chat before changing providers. Changing providers also clears the current conversation.

The assistant can suggest edits through a review form. Verify sources, titles and amounts before saving. Structured suggestions, citations and charts depend on model output. Imported text is untrusted. Instructions discourage following embedded commands and the model has no direct write tools. AI rules send authorized context on schedule after configuration. Review the permissions before enabling them.

External imports are manual, one-way snapshots with confirmation. Supply short-lived access tokens obtained through the provider's authorized flow and replace expired tokens on the server. Google reads the next 100 events, Outlook up to 100 in the next 30 days and Plaid current balances. Reimport replaces matching imported IDs. Removed source events can remain locally. Check currency and avoid double-counting Plaid balances against manually entered transactions.

## Verification and limitations

Run `npm run lint`, `npm run check`, `npm test` and `npm run build`. With the device workspace running on port 3000 and Chromium at /usr/bin/chromium, run `npm run smoke`. The server test uses a temporary SQLite database, a loopback streaming fixture and port 35171. Browser checks exercise mobile creation, persistence, navigation, customization, search, task edits, deletion and account creation.

Live providers require separate verification. There is no built-in OAuth renewal, continuous two-way sync, Gmail or Notion connector, document OCR, automatic market feed, push delivery, cross-device live refresh or multi-user isolation. Some workflows use shared record forms, including manual reviews, travel plans and learning roadmaps. The editor uses Markdown with formatting controls and preview. AI quizzes and study plans are conversational. Scheduling runs inside the Node service with no external queue or retry worker. This is intended for a small private installation and has not had an independent security audit.


## Horizon upgrades

Use Edit layout to drag a widget by its grip, resize from its lower corner or save and recall named presets. Auto size returns to flowing cards. Below 720 pixels of available grid width, use Customize for ordering. Manual sizing can make long cards scroll.

Finance groups expenses by category. Click a category to inspect charges. The forecast multiplies the selected period's average daily net income by 30 days per month, including days without entries. Estimates assume a constant rate and no interest. Recurring candidates require three equal charges with matching titles spaced 27–33 days apart. Review candidates before saving. Enter total cost basis and current total value to see unrealized gains. Savings projections use fixed monthly contributions.

Ask Nexus stays open across pages. Local suggestions use workspace records in the browser. Provider requests still require private mode and explicitly allowed record types. Dictation uses the browser speech service after consent and can require an external browser window with microphone permissions.

## Voice commands

On the Vercel dashboard, tap the microphone on Overview and allow microphone access. Tap Stop & transcribe to submit the recording to Gemini Transcribe 1. Nexus sends the transcript to Gemma 4 31B and shows any proposed changes for review. Both models use the configured Google AI key.

### Self-hosted voice commands

Select the microphone in the top bar and tap Dictate, or use keyboard dictation inside the command box. The browser may send audio to its speech service. English command matching runs on the device and works with typed transcripts offline. Use digits for amounts and exact record names when editing. Try “Add task call Sam tomorrow”, “I spent $25 on groceries”, “Change groceries amount to 30”, or “Open Calendar”. Select a matching record and check the proposed fields before saving. Inside an editor, expand Dictate a field and say “category food” or “date Friday”. In a configured AI workspace, Review in Ask Nexus copies the transcript to the assistant for review before sending.

### Optional on-device Gemma

Open Voice command and choose Enable Gemma on each device. WebLLM loads Gemma 3 1B (4-bit) from Hugging Face and its compiled runtime from GitHub. Allow about 1 GB for downloads and additional working memory. A secure browser with WebGPU and shader-f16 support is required. WebGPU or the model host can be unavailable in embedded browsers. The browser may evict cached files. Turning Gemma off stops interpretation and retains the browser cache.

Dictate runs interpretation automatically when enabled. For keyboard dictation, select Interpret with Gemma. Gemma receives the transcript, current page and available record types in browser memory. The application matches proposed commands to records locally. Check each proposal before saving. Ambiguous matches require individual review. Model output can omit actions, misunderstand dates or misinterpret numbers. The model has no direct write access. This voice feature is separate from provider-backed assistant chat.

## Push notifications

Closed-app alerts are optional. They require a scheduler and a Redis queue in addition to the Vercel deployment. Check current provider quotas and pricing before enabling them.

1. Run `npx web-push generate-vapid-keys` locally. In Vercel Production environment variables set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` (such as `mailto:you@example.com`).
2. Create an Upstash Redis database and copy its REST credentials into `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
3. Generate two different random secrets of at least 32 characters with a password manager. Set `CRON_SECRET` and `PUSH_SETUP_CODE`. Redeploy Production. Never put secrets in URLs, chat, source control or VITE_ variables.
4. Configure a trusted scheduler supporting custom headers (such as cron-job.org) to GET `https://personal-dashboard-bob.vercel.app/api/push` every minute with the Authorization header set to `Bearer YOUR_CRON_SECRET`, replacing the placeholder. Vercel Hobby cron alone cannot run every minute.
5. On iOS 16.4 or newer, add Nexus to the Home Screen from Safari, launch it from there, and choose Settings → Push notifications → Enable & test. Allow alerts and enter the setup code. After a minute send another test to check scheduler status.

Nexus uploads delivery times and the device push subscription, without task titles or financial amounts. Reopen online after offline edits and at least monthly to renew the 31-day schedule. Simultaneous alerts are grouped. Delivery depends on network, scheduler and device settings. Keep critical reminders in a separate reliable calendar.

### Private Nexus on Vercel

Run nexus.sql in the Supabase SQL Editor. Configure SUPABASE_URL and SUPABASE_SECRET_KEY in Vercel Production. Set NEXUS_PRIVATE=true and NEXUS_SETUP_CODE to a password-manager-generated random string of 32 or more characters. Keep these server secrets out of Git and chat. Redeploy. Set NEXUS_ORIGIN if using a different canonical HTTPS origin from https://personal-dashboard-bob.vercel.app (omit trailing slash).

Keep both NEXUS_PRIVATE=true and NEXUS_SETUP_CODE configured. Enter the code once per browser. Anyone with the code can sign in again, even after revocation. If exposed, rotate the code, redeploy and revoke unwanted sessions in Settings → System. Disable old deployments separately.

Sessions persist until revoked or signed out. The secure cookie renews on device checks subject to browser limits. Clearing cookies or extended inactivity may require the code again. Valid older sessions upgrade on their next check. Static files remain public and existing IndexedDB copies stay local.

Open the browser holding your primary workspace first. Accept the import prompt to copy its records, preferences and chat into PostgreSQL. Existing IndexedDB copies remain available for export in Settings. If the cloud already contains a workspace, other local copies are not automatically merged. Reload to retrieve edits from other devices. Stale saves are rejected. Run `nexus-storage.sql` in Supabase SQL Editor to enable split storage. The first successful save after activation moves records into category partitions and copies embedded attachments into the private Storage bucket. Downloaded JSON backups still contain the attachment contents. The 4.2 MB save-request limit applies to workspace JSON, and each separate file can be up to 3 MB. Storage objects are retained when records are removed. Optional scheduled push alerts still require their separate queue.

Run VITE_DEVICE_ONLY=true VITE_NEXUS_PRIVATE=true npm run build followed by node supabase-smoke.mjs for a Chromium test using a simulated Data API and touch input.
