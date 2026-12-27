# KAIRO · Neon setup and test record

## Environment

The Codex Neon plugin is installed at user scope. Start a new Codex session to load its MCP connection. The CLI was authenticated through OAuth and verified with live calls. No separate MCP call was tested.

The app is linked to project `KAIRO`, branch `production`. Neon CLI 9.25.0 pulled 11 variables into the ignored .env.local file. Use the Neon CLI from this directory for future configuration. Never copy the env file into public or Android assets.

## Changes

- The static Next.js client uses the Neon Auth browser SDK for email sign-up, login, session and logout. The user's chosen name is stored with their plan. There is also a temporary sample day that does not require a login.
- next.config.ts exposes only public service endpoints for Auth, Realtime and the deployed KAIRO Function. The frontend is local. No public web hosting was configured.
- neon.ts declares the branch services. api.ts is the deployed authenticated Hono Function. It checks the JWT against Neon Auth JWKS and derives ownership from the subject. A missing bearer token returns 401. The browser origins currently cover local testing and Capacitor. Add any future hosting origin to Auth and Function settings before publishing.
- schema.sql was applied to production. public.kairo_planners stores one versioned JSONB planner per user. This is the initial planner model. Normalized area-specific records, offline queues and permanent monthly snapshots are future work. Monthly totals currently use dated completions.
- The Function uses a shared pg pool, attachDatabasePool and Drizzle. Updates require the last read revision. Realtime seals a query per owner on the server and supplies new revisions to the browser. The browser fetches the updated plan.
- Ask KAIRO requests the Gateway catalog and can request one suggested title for review through the shared organization gateway. This is separate from personal Gemini keys. Gemini key management and full app-wide assistant tools are pending. Before enabling paid traffic add usage controls and a per-user budget.
- The Capacitor Android project is in android/. A native SDK was not detected, so packaging and device checks remain open.

## Reproduce the local build

From the KAIRO folder run `npm ci` if needed, then `npm run build`, `npx cap sync android` and `npm start`. The static site is served at http://localhost:3000. The server was started with the equivalent local serve command. For a fresh clone, first link to the intended Neon project and pull its environment. Production is already provisioned. A regular frontend rebuild does not require redeployment of the Function.

## Observed results

Selected console lines from the production build, Capacitor sync and headless Edge runs follow. Repeated token and session requests are omitted.

```text
✓ Compiled successfully in 566ms
  Finished TypeScript in 4.5s ...
✓ Generating static pages using 4 workers (3/3) in 98ms
[info] Sync finished in 0.091s

GET token 200
GET planner 200
PUT planner 200
GET live 200
Realtime second tab received new goal
Realtime completion ok
Reload persistence OK
GET models 200
POST suggest 503
Gateway 503 {"error":"AI Gateway needs model access or credits. You can still add a goal manually.","status":403}
POST sign-out 200
Logout OK
PASS widths 320-1280, meal, complete/undo, scheduled, calendar, progress, recurring edit
No Neon secrets found in static build
```

The test signed up a temporary account, set a display name, opened a second tab, added a dated recurring goal and completed it in the first tab. The second tab received both changes without reloading. The completed goal survived a fresh page load. A second run used the existing login. The temporary planner row, account and locally generated credentials were removed. The static check scanned for exact database URL, gateway token and Realtime secret values. It was not a comprehensive security audit.

**Gateway generation is blocked.** GET /v1/models returned 200 with 27 catalog entries. The CLI reported no enabled models until credits are available. The upstream generation attempt returned 403 and the app displayed a 503 with a manual option. No card was added and no credits were purchased. Retest after the organization owner enables model access at [Neon Billing](https://console.neon.tech). The other four services passed the browser workflow.


## Horizon revision · Current status

The current composer calls the personal Gemini integration, superseding the earlier title-only shared gateway UI. The existing Neon Gateway connection is independent. Each account can manage its own key in Profile or Gemini settings. Key saving tests the available Flash model catalog. Generation can still be limited by model permissions and quota.

The deployed KAIRO Function now uses a separate kairo_credentials table with authenticated encryption bound to the owner. Preserve the deployment secret KAIRO_KEY in protected storage. The local deployment copy lives in ignored .env.local. Always use neon deploy --env .env.local for changes to the Function. Losing or replacing the secret without migrating encrypted values requires users to reconnect their keys. The raw Gemini key is never returned by the status endpoint. Removing a key disconnects KAIRO and does not revoke it at Google.

The production build, Android asset sync and 5 automated tests passed. Edge checks covered all four custom section entry points, cropping and cancel, theme selection, timer controls, weekly navigation, sample proposals and undo at mobile and desktop widths. A temporary production test account verified Realtime updates, saving client and duration, section, theme and square avatar persistence after refresh, invalid key rejection (422), and missing-key behavior (400). The test account and planner row were removed. The static bundle check found no literal value of KAIRO_KEY, DATABASE_URL, NEON_AI_GATEWAY_TOKEN or NEON_REALTIME_SECRET.

Gemini success responses were simulated in the automated test. No valid personal Gemini credential was provided for a live generation. A native APK was not run. Progress totals are computed from saved occurrences and grouped by calendar month. They are not a separate long-term warehouse. The timer is tied to the visible task row and resets on unmount. The planner still uses one versioned document per account with a 1 MiB request limit. Normalize task history before much larger scale.
