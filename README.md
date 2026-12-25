# JARVIS (stages 1-4, core)

    React + TS UI --REST /api, WebSocket /ws--> FastAPI --> Claude API (+ web search)
                                                   |--> SQLite (tasks, memory, chat, audit)

## Run (Python 3.10+, Node 20+)
    cd backend
    python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
    pip install -r requirements.txt
    cp .env.example .env        # add your Anthropic API key and a token
    uvicorn main:app --reload

    # second terminal
    cd frontend && npm install && npm run dev

Open http://localhost:5173 and enter your token in Settings. API docs: http://localhost:8000/docs

## Needs keys or permissions
- Chat and web search: Anthropic API key (billed; web search must be enabled for your account).
- Voice: microphone permission; Chrome or Edge recommended. The browser may send audio to its vendor's speech service.

## Limits and deployment
Single user, local use. SQLite is not encrypted. Before going online: HTTPS, real user accounts,
rate limits, PostgreSQL, and a reverse proxy serving `npm run build` output and forwarding /api and /ws.

## Next
Gmail/Calendar (OAuth), document uploads, scheduler with approvals, agents, device control.

## Put it on GitHub
Create an empty **private** repository, then in this folder:

    git init && git add . && git commit -m "JARVIS"
    git branch -M main
    git remote add origin https://github.com/YOUR-NAME/jarvis.git
    git push -u origin main

The Actions tab then shows whether the app builds.

## Deploy (example: Render)
GitHub Pages cannot run the backend. On Render: New > Web Service > connect the repository (Docker is detected).
Add environment variables ANTHROPIC_API_KEY and JARVIS_TOKEN (32+ random characters).
Never commit them. To keep data across redeploys, attach a persistent disk at /data and set DB_PATH=/data/jarvis.db.
Run a single instance. Reminders only fire while the server is awake, and are announced only while the app is open.

## Actions, documents, phone
Ask JARVIS to add tasks or reminders, remember a fact, or search uploaded documents (keyword search; matching excerpts are sent to the Claude API).
On a phone, open the deployed site and use the browser's Add to Home Screen.

## Keys and Google setup
Enter keys in Settings (HTTPS only when online). They are encrypted with a key derived from JARVIS_TOKEN.
In Google Cloud: create a project, enable the Gmail API and Google Calendar API, set up the consent screen,
add yourself as a test user, and create an OAuth client of type Web application with redirect URI
https://YOUR-SITE/api/google/callback (local: http://localhost:5173/api/google/callback).
In testing mode Google expires the connection after 7 days; reconnect in Settings.

## Supabase (replaces the SQLite and access-token steps above)
1. Authentication > Users: add your user with a password, auto-confirmed. Then turn off new sign-ups.
2. Set the variables in backend/.env.example on your host. DATABASE_URL: Connect > Session pooler. Never use the service_role key.
3. Sign in under Settings. No persistent disk or DB_PATH is needed. One owner account only.

## Voice and notifications
Save an ElevenLabs key in Settings (billed by ElevenLabs; replies are cut at 2,500 characters when spoken). Without it the browser voice is used.
Tap "Turn on notifications" on each device (needs HTTPS; on iPhone add to Home Screen first). The server must be awake to send.

## Self-update
Create a fine-grained GitHub token for this repository only, with Contents and Pull requests set to read and write.
Save it and owner/name in Settings. Describe a change in Update, review the pull request, then merge.
Protect the main branch. Only the six files listed in EDITABLE can change; your source code is sent to the Claude API.

## Approvals and smart home
Email send/trash/archive, calendar events and device actions wait in the Approvals tab until you approve them.
Reconnect Google to grant the new permissions. For devices, save your Home Assistant remote https URL and a long-lived access token.

## Tests
Run `pip install pytest && python -m pytest backend -q`. GitHub Actions runs them on every push and pull request.

Chats, documents, notes, memory and automation results saved from now on are encrypted with JARVIS_TOKEN. Keep it safe and never change it, or they cannot be read.

## Meetings and instant triggers
Meetings: name a project and pick a recording (ElevenLabs, billed) or a text transcript, up to 20 MB. Get consent before recording people.
Triggers: in Automation, open "Instant trigger" and use that URL and header in an Android automation app such as MacroDroid or Tasker.
Keep the key private. A trigger on a repeating automation restarts its schedule from that moment.

## Android wake app (in android/)
Get a free AccessKey at console.picovoice.ai (check its plan terms). In GitHub: Actions > android > Run workflow, then download the
jarvis-wake artifact and install the APK. Enter your site address and key, tap Start listening, and allow opening over other apps.
It pauses for 60 seconds after waking. Listening uses battery and must be started again after a reboot. A new build may need the old app uninstalled first.
Screen tests: cd frontend && npm test

## Apps, search, email triggers
"Open YouTube" shows a button to tap. Document search asks Claude to match by meaning (extra cost; newest 100 excerpts).
For email triggers, have MacroDroid watch for a Gmail notification and call the automation's Instant trigger URL.

## Hands-free apps, email triggers, volume orb
Android app: say "Jarvis", pause, then "open <app name>". Anything else opens the website. Allow opening over other apps.
Automation > When an email arrives: Gmail search syntax, checked about once a minute, read-only, up to 3 new emails per check.
Settings: "Orb follows my volume" uses a second microphone stream; turn it off if voice recognition stops.
