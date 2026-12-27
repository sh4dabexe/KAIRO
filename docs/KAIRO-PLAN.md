# KAIRO — Horizon product and build plan

**Project** Habit tracker · **Platform** Mobile-first web app, then Android via Capacitor · **Status** Design selected, implementation pending

KAIRO should answer three questions in a few seconds. What matters today? What has a fixed deadline? How consistent have I been this month?

**Approved visual direction — the third phone, on the right.** Keep its sunrise, layered mountains, deep navy surface, apricot controls and small illustrated icons. Use the two other phones for comparison only. The screenshot contains sample data. A new account starts empty.

![KAIRO dashboard comparison. Horizon is the rightmost design.](./KAIRO-dashboard-concepts.png)

## 1. Scope and decisions

| Decision | Commitment |
|---|---|
| Identity | KAIRO wordmark and a stylized K. Welcome offers Log in and Sign up. Ask for a display name once after registration. |
| Primary experience | Today brings together four areas, two checklists and one daily progress number. DSA starts as the highest-priority study goal. |
| Navigation | Today, Areas, Calendar and Progress. Profile opens settings. A bottom-right assistant is available from signed-in planning screens. |
| History | Record each occurrence separately. Keep a monthly record under its year, with drill-down to individual dates. |
| Platforms | Build the responsive web interface first. Bundle the same client for Android. Keep a separate online API connected to Neon Postgres. |
| AI | Optional Gemini key per account, entered in Profile. Manual planning works without AI. Preview changes before applying them. |
| Privacy | Each account owns its records. Protect keys and personal reflections. Keep reminders usable offline on Android. |

**Proposed defaults** include email authentication, server-side storage for encrypted Gemini keys, a fixed sunrise theme, 24-hour or 12-hour times from device preferences, and a Monday-first calendar. These can change without redesigning the main flow. No particular auth vendor, Gemini model, exam date or workout is assumed.

**Delivery levels**

- **Web MVP** covers accounts, Today, all four areas, manual task creation, recurring habits, scheduled goals, calendar and monthly history.
- **Personal Android release** adds specialized planners, Gemini, local reminders, offline editing, secure sync and account controls. The release checklist in section 12 applies before daily use.
- **Later** includes home-screen widgets, automatic time-of-day scenery, syllabus file import, advanced budgeting and optional extra themes. Keep these out of the first build.

## 2. Navigation and first use

```mermaid
flowchart TD
    Launch[Open KAIRO] --> Session{Signed in?}
    Session -->|No| Welcome[Welcome]
    Welcome --> Register[Sign up]
    Welcome --> Login[Log in or recover account]
    Register --> Name[Enter display name]
    Login --> Profile{Profile complete?}
    Session -->|Yes| Profile
    Profile -->|No| Name
    Profile -->|Yes| Today[Today]
    Name --> Today
    Today --> Areas[Areas]
    Today --> Calendar[Calendar]
    Today --> Progress[Progress]
    Today --> Settings[Profile and settings]
    Areas --> Editor[New or existing goal]
    Calendar --> Editor
    Today --> Editor
    Assistant[Assistant] --> Preview[Review changes]
    Preview -->|Approve| Save[Save changes]
    Editor --> Save
    Save --> Today
```

| Screen | What the user sees and does |
|---|---|
| Welcome | Full-height Horizon sky, mountains and KAIRO wordmark. Apricot **Sign up** and outlined **Log in** near the bottom. |
| Sign up / Log in | Email, password, show password, recovery and verification where required. Preserve entered email after errors. Explain expired links and offer resend. |
| Name | “What should we call you?” Display name, Continue. Trim whitespace, allow Unicode, reject blank names. Offer optional preferences later. |
| First Today | “Good morning, [name]”, date, “No goals yet”, four shortcuts and **Add your first goal**. Offer optional examples such as DSA practice. Never seed fake completions. |
| Areas | Four full area names with a short summary, active plans and unscheduled items. A Today shortcut goes directly to that area's detail screen. |
| Calendar | Week strip, expandable month view and agenda. Tap a date to view, add or move work. Distinguish repeating habits, deadlines and overdue tasks. |
| Progress | Current month, habit grid, area summaries, scheduled outcomes, year selector and archived months. Tap a day for its actual checklist. |
| Profile | Name, avatar, time zone, week start, quiet hours, reminders, Gemini, sync status, privacy, export, sign out and account deletion. |

Android Back closes the keyboard, then a sheet, then the detail screen. Preserve the selected tab, date and scroll position. Unsaved edits prompt Save draft or Discard. On a shared device, returning to a signed-out account requires login.

## 3. Horizon interface specification

### Today screen, top to bottom

| Region | Design and behavior |
|---|---|
| Header | Edge-to-edge pale sky under the status bar. Dark K mark and KAIRO at left, circular profile photo or initials at right. Tap avatar for Profile. |
| Greeting | Local morning, afternoon or evening greeting in dark navy. Localized date below. Long names wrap before they overlap the avatar. |
| Progress | Large bold percentage, fine vertical divider and “6 of 10 goals” on two lines. Rounded apricot progress track below. Tap to see the daily breakdown. |
| Landscape | Peach sun just above distant mountains, tiny birds, layered blue ridges, pine silhouettes and a winding river. Fade the foreground into the exact navy body color. Keep the sky behind text uncluttered. |
| Area shortcuts | Two columns, two rows. Health and Mind above Academics and Finance. Illustrated icon at left, short label at right. Entire tile is tappable. |
| Daily goals | Section heading and small apricot plus with a large hit area. Empty outlined squares, checked apricot squares with dark ticks and muted struck-through text. Pin the next open DSA habit first by default. |
| Scheduled | Time and clock on the left, divider and task title on the right. Add a trailing checkbox so scheduled work is actionable too. Show overdue items in a labeled group within this section. |
| Assistant | Round apricot button with dark sparkles above the bottom-right navigation edge. Reserve scroll padding so it never hides a task. Hide while typing or in focus mode. |
| Bottom bar | Fixed dark navy bar with four labeled icons. Selected tab has apricot label, icon and small underline. Respect device gesture insets. |

The plus in Daily goals opens the repeating editor. The plus in Scheduled opens the dated editor. Both allow changing type. The landscape scrolls away with the header so the lists can use the full viewport. The bottom bar stays visible.

### Design tokens

Proposed implementation values, visually matched to Horizon. Test against the final artwork.

| Token | Value | Use |
|---|---|---|
| Midnight | `#091C36` | Main background, dark text on sky and accent |
| Deep navy | `#07172D` | Bottom navigation and sheet backdrop |
| Slate blue | `#192F4A` | Area tiles, scheduled rows and sheets |
| Raised blue | `#233F60` | Pressed and selected surfaces |
| Sky / dawn | `#A9DFF5` → `#FFD8C1` → `#FFE6AD` | Hero gradient behind illustration |
| Apricot | `#FFB468` | Primary actions, active tab, checks |
| Sunset | `#FF905B` | Progress fill gradient start |
| Snow / mist | `#F7FAFF` / `#BFCEE1` | Main and secondary text on navy |
| Success / attention | `#78DABA` / `#FFAC9F` | Status with text and symbol |

- **Typography** — Bundle Manrope with system sans fallback. Use 56–64 px bold for progress, 24 px bold greeting, 20 px bold section titles, 16 px medium rows, 14 px metadata and 12 px navigation. Support text scaling and tabular numbers.
- **Spacing** — 4 px base, 20 px phone gutters, 12 px grid gaps, 24 px between sections. Target 60 px tiles, 52 px rows, 16 px card corners, 24 px sheet corners and 56 px assistant button. Use 48 × 48 minimum touch targets in logical units.
- **Responsive layout** — Design at 390 × 844. Check 320, 360, 412 and 768 px widths. At 1024 px and above, use a sidebar, a wide landscape header and adjacent checklist columns within a centered 1120 px content area. Collapse to one column at large font sizes.
- **Motion** — 150–220 ms check and sheet transitions, 300 ms progress fill. Honor reduced motion. No continuous animation behind text.
- **Accessibility** — Aim for WCAG AA contrast, 4.5:1 for normal text and 3:1 for large text. Add focus rings, keyboard operation, TalkBack names, status announcements and text equivalents for charts. Avoid color-only status cues.

## 4. Icons and design assets

Use custom artwork for brand and area icons. Use one consistent outline family such as Lucide React for controls. Names below are visual specifications. Confirm available component names during implementation.

| Placement | Icon brief | Color or state |
|---|---|---|
| App launcher and wordmark | Angular slanted K with a horizon cut | Navy on sky in header. Apricot on navy launcher. Supply Android adaptive foreground, background and monochrome layers. |
| Health | Small rounded dumbbell with two plates | Peach and coral highlights |
| Mind | Open lotus with layered petals | Rose and blush |
| Academics | Open textbook with visible center seam | Warm ivory with pale blue pages |
| Finance | Gold wallet with clasp | Amber and cream |
| Today / Areas | House / stacked layers | Selected apricot, inactive mist |
| Calendar / Progress | Calendar days / rising bars | Selected apricot, inactive mist |
| Assistant | Pair of four-point sparkles | Navy on apricot, accessible name “Ask KAIRO” |
| Creation and editing | Plus, pencil, repeat, clock, bell, check, undo | 20–24 px, consistent 2 px strokes |
| Planning tools | Utensils, timer, code brackets, microphone, film frame, receipt | Maintain a single outline style inside detail pages |
| Profile and security | User circle, settings, key, eye, fingerprint, cloud sync | Text labels for sensitive actions |

**Asset handoff checklist**

- [ ] Draw an original, scalable K mark and wordmark. Export SVG and Android launcher assets. Check circular and rounded-square masks.
- [ ] Create separate sky, mountain, river and foreground layers for Horizon. Export phone and wide crops. Keep greeting, statistics, buttons and labels as live UI.
- [ ] Deliver four matching illustrated area icons on transparent backgrounds at 32, 64 and 96 px or as SVGs. Verify clarity at the smallest size.
- [ ] Prepare a monochrome Android notification icon, splash mark, avatar fallback and empty-state illustration.
- [ ] Bundle fonts and permitted assets locally with license notices. Keep the concept sheet and supplied reference images out of the production bundle.
- [ ] Review finished Today screenshots alongside the rightmost concept at normal phone size. Check typography, scenery, hierarchy and bottom navigation.

## 5. Goal editor and scheduling rules

**Fast path** — Tap plus, enter a title, choose an area and save. Prefill the current date or selected calendar date. Reveal advanced fields on demand.

| Field | Rule |
|---|---|
| Title and area | Required. Optional plan, notes, linked topic or project. |
| Goal type | Daily for recurring habits, Scheduled for dated one-offs, Later for unscheduled ideas within an area. Later has no checklist or reminder until planned. |
| Timing | Local date, optional start time, duration, time zone, optional end date and reminder offset. Allow all-day deadlines. |
| Repeat | Every day or selected weekdays, start date, optional end date, pause, resume and exceptions. Separate meal slots can each have a schedule. |
| Priority | High, normal or low. DSA defaults to high. Fixed deadlines stay visible even during a DSA block. |
| Controls | Complete, undo, edit, skip this occurrence, reschedule, pause a routine, archive. Confirm destructive bulk changes. |

A goal is the plan. An occurrence is a particular instance of it. Today, Calendar, notifications and the assistant all update the same occurrence.

1. **Create** a routine once. Editing a repeating item asks “Only this one” or “This and future”. Keep earlier dates intact.
2. **Prevent conflicts** by checking overlapping timed blocks, fixed appointments and available study hours. Offer alternative times. Let the user decide whether to overlap.
3. **At midnight** close unfinished daily occurrences as missed. Generate the new day's list once. Keep overdue scheduled work visible until completed, moved or canceled.
4. **Reschedule** a dated goal by moving its occurrence, retaining its original due date for late reporting. Update reminders. Snoozing only changes the alert.
5. **Undo** reverses the same completion, updates all views and restores any still-relevant reminder. An archived habit stops generating future work.
6. **Time changes** keep routine times local to the selected zone. On zone changes ask whether dated appointments keep wall time or absolute time. Handle skipped daylight-saving times at the next valid minute and repeated times once.

## 6. Four area workspaces

### Health and physical

- **Workout planner** — Weekday templates, exercise name, sets, reps, weight and unit, duration, rest interval, notes, time and reminders. Duplicate a routine to another day. Mark individual exercises or finish the session.
- **Meal planner** — Breakfast, lunch, dinner and custom slots. Add multiple foods with type, quantity and unit. Set meal time and weekdays independently of workouts.
- **Counting rule** — A planned workout or meal is one goal by default. Exercises and ingredients are details. Completing three sets should never add three extra goals.
- **Optional later** — Body measurements and personal trend charts. Start with user-entered plans and no prescribed diet or workout.

### Mental and spiritual

- **Focus mode** — Choose one task and duration. Show a calm full-screen countdown with Pause, Resume and Finish. Restore elapsed time after backgrounding. Ask before marking the linked goal complete.
- **Quiet time** — Custom meditation, spiritual practice, breathing or reflection reminders. Offer a short “I need a break” screen with a quiet timer, brain dump and one next action.
- **Journal and mood** — Optional mood entry and dated free text. Private by default, excluded from assistant context, dashboard previews and notifications. Avoid scoring moods or penalizing quiet days.

### Academics and skills

- **Semester 2** — User enters term dates, subjects, syllabus units, topics, difficulty, priority, estimated sessions, exam dates and preferred revision buffer. Reorder subjects and topics. Show planned finish date and remaining sessions per subject.
- **Study planning** — Reserve fixed commitments and DSA time, subtract revision days, then place topics in available blocks by priority and deadline. Preview conflicts. If 18 sessions need 12 slots, report a six-session shortage and offer changes before scheduling.
- **DSA** — Dedicated practice queue, topic, problem name, link, difficulty, attempt status, notes, next review date and daily target. Pin the next problem to a recurring practice block. Missed blocks leave the problem in the queue once. Keep problem counts separate from session counts.
- **Communication** — Schedule speaking, reading aloud, mock interviews or presentation practice. Link a client pitch to an existing practice task without duplicating it.

### Financial and soft skills

- **Editing pipeline** — Lead → Contacted → Confirmed → Editing → Review → Delivered. Record client, project, deliverables, due dates, revisions and follow-up dates.
- **Milestones** — Work backward from delivery to draft, feedback and final export. Review generated milestones before adding them to Calendar.
- **Money** — Record agreed fee, currency, partial receipts, dates and remaining balance. Separate delivery from payment. Count actual receipts by payment date and currency. Do not combine currencies without an explicit conversion rule.
- **Soft skills** — Track outreach, negotiation, follow-ups and communication practice. Reuse linked academic practice records when relevant.

## 7. Progress and monthly records

| Metric | Definition |
|---|---|
| Today | Completed items due today divided by all active items due today, including later today. Count each daily and scheduled occurrence once. Show the fraction and rounded percentage. With zero items show “No goals yet”. |
| Daily consistency | Completed recurring occurrences divided by eligible recurring occurrences. For the current month include closed days only and show today's live progress separately. Exclude planned rest, paused dates, cancellations and future dates. Intentional skips and misses are separate uncompleted outcomes. |
| Scheduled outcomes | Group by original due month. Show on time, late, overdue, rescheduled and upcoming. Rescheduling is a flag, never an additional goal. A past deadline completed today does not inflate today's denominator. |
| Study | Show completed topics over total topics per subject, DSA problems solved and reviews pending. A study block alone does not mark a topic mastered. |
| Finance | Show payments received by month, outstanding balance and delivered projects. Keep currencies separate. |

**Monthly archive** — Progress → Year → Month → Day. Show a scrollable habit grid with labeled states, completion counts by area and separate scheduled outcomes. A year view lists 12 months and totals from underlying counts. Avoid averaging percentages with different denominators.

Store one summary per account and local year-month, such as `2027-01`. Rebuild it from dated occurrences and payments when a correction arrives, including after offline sync. Finalize the prior month on rollover or next launch. Keep history available after renaming or archiving a plan. Show an empty month as “No records”.

**Acceptance example** — Five planned practice days, three completed, one skipped and one missed gives 3/5 or 60%. Two rest days do not change that result. Completing a separate client delivery changes scheduled outcomes only.

## 8. Gemini assistant

**Setup** — Profile → AI assistant → Gemini API key → Test connection → Save. Explain that the owner's Gemini project handles usage and billing. Show a masked suffix, connection status, Replace and Remove. Never show the saved full key again. Removing a stored key disconnects KAIRO. Revoking the original key at Google is a separate action.

**Allowed actions** — Read relevant plans and progress, find free time, draft and edit tasks, propose recurring routines, populate meals or workouts, schedule project milestones and summarize monthly activity. Scope reads to the current account and enabled areas. Keep journal text, keys, passwords and account administration outside the tool set.

```mermaid
flowchart LR
    Ask[User request] --> Context[Allowed app data]
    Context --> Draft[Structured proposal]
    Draft --> Check[Validate dates and conflicts]
    Check --> Review[Show proposed changes]
    Review -->|Edit| Draft
    Review -->|Cancel| Stop[No changes]
    Review -->|Approve| Commit[Apply once]
    Commit --> Sync[Refresh tasks and reminders]
    Sync --> Undo[Offer undo]
```

| Example request | Expected behavior |
|---|---|
| “Schedule DSA at 8 every morning except Sunday.” | Clarify AM or PM if unclear. Preview six weekdays, local time, start date and overlaps. |
| “Add oats, 60 g, at 8 AM daily.” | Offer the breakfast plan and check for an existing breakfast entry before creating a second one. |
| “Send the client video by Friday.” | Clarify the project and deadline. Propose editing milestones. Do not send files or contact anyone. |
| “Move my evening tasks to tomorrow.” | Show affected items, preserve fixed commitments unless explicitly changed, warn about deadlines and require confirmation. |

Validate all structured changes on the server. Never execute model-generated SQL. Recheck record versions before applying a preview. An expired preview, canceled request or failed validation cannot partially change the planner. Use a request ID to make retries safe. Offer manual editing when offline, out of quota or disconnected.

## 9. Android reminders and offline use

- Request notification permission when the user creates the first reminder. Explain the benefit. If denied, keep tasks functional and provide a settings shortcut.
- Default to local reminders with configurable lead time. Offer **Done**, **Snooze** and **Open**. Default to generic lock-screen wording with an opt-in for full task names. Never display journal content.
- Support quiet hours, per-area controls and optional morning and evening summaries. Show the effective alert time when quiet hours delay it.
- Link each alert to an account, occurrence and offset. Cancel stale alerts after completion, rescheduling, deletion or logout. Reconcile after reboot, time changes, sync and app resume.
- Use a rolling reminder window and show how far ahead reminders are scheduled. Check Android exact-alarm access only when needed. Explain approximate delivery if permission is unavailable. Test on a real phone with the app closed and airplane mode on.
- After first authentication, allow cached plans, checklists, journal and calendar to work locally. Queue offline edits. AI, first login and new cloud data need connectivity. Show pending changes, last successful sync and retry.
- Browser preview should display the reminder settings and clearly indicate when native alerts require Android. Cross-device edits reach an offline phone only after sync.

## 10. Architecture and data ownership

The current project contains a Next.js, React, TypeScript and Tailwind starter, an earlier proposal and reference images. This plan takes precedence where the proposal differs. The following components are planned work.

```mermaid
flowchart TD
    Web[Responsive web client] --> API[Authenticated HTTPS API]
    Phone[Capacitor Android app] --> Store[Local SQLite and sync queue]
    Store --> API
    Phone --> Alerts[Local notifications]
    API --> DB[(Neon Postgres)]
    API --> Vault[Protected account secrets]
    API --> AI[Gemini API]
```

- **Client** — Share React components, design tokens, input validation, schedule logic and domain types. Build static client assets for Capacitor. Keep dynamic server routes in a separately deployed API. Validate the Android shell early.
- **Storage** — Use IndexedDB for web offline data and SQLite for Android behind a common interface. Protect sensitive caches with encryption. Keep device encryption material in Android Keystore. Exclude private data from unprotected backups.
- **Accounts** — Use managed authentication. Verify each session on the backend. Derive the owner from the verified session, enforce ownership in queries and add tested Postgres row-level policies. Never trust a client-submitted owner ID.
- **Credentials** — Keep the Neon connection string on the server. Store each user's encrypted Gemini key on the backend, with encryption keys in a separate secret manager. Only the authorized service can decrypt it for a request. This allows cross-device use and requires trusting that service. Never persist raw keys in browser storage, APKs, analytics, logs or exports.
- **Sync** — Give each mutation a unique ID and each record a revision. Push queued edits, pull changes since a cursor and retain deletion markers until acknowledged. Replayed notifications and retries must be idempotent. Surface competing edits to time, completion or money for review.
- **Account lifecycle** — Separate caches per user. Warn about unsynced edits before sign-out, then clear local credentials, protected caches and notifications. Offer JSON export and CSV histories. Require reauthentication for deletion and explain backup retention. Offer biometric app lock on supported devices.

### Proposed Neon schema

| Group | Tables | Important constraints |
|---|---|---|
| Account | profiles, preferences, devices, assistant_credentials | Auth user ID, zone, reminder settings, device scope, encrypted secret reference |
| Planner | areas, plans, tasks, recurrence_rules, exceptions | Owner, area, type, priority, effective dates and archive status |
| History | occurrences, completion_events, month_summaries | Stable occurrence ID, original slot, current due time, state, local history date. Unique owner + task + original slot, unique owner + year-month summary |
| Health | workouts, exercises, meals, meal_items | Parent plan, ordered items, positive quantities and units |
| Mind | focus_sessions, journal_entries, mood_entries | Separate protected content from general task descriptions |
| Study | semesters, subjects, units, topics, problems, attempts | Ordered priorities, expected effort, review dates and progress |
| Work | clients, projects, milestones, payments | Currency, integer minor units, receipt date and linked tasks |
| Operations | reminder_bindings, sync_mutations, assistant_changes | Device and occurrence identity, request ID, revision, minimal undo data |

Store absolute timestamps in UTC plus the intended scheduling zone and calendar date. Use owner-aware foreign keys to prevent cross-account links. Keep events as the source for rebuilding summaries.

### API responsibilities

| Area | Operations |
|---|---|
| Profile | Read and update own preferences, manage sessions, export and delete |
| Planning | List a date range, save templates, edit occurrences, complete, undo, reschedule and archive |
| Area records | Manage meals, workouts, focus sessions, subjects, problems, projects and payments |
| Progress | Fetch month, year and day details. Recompute affected summaries on edits |
| Assistant | Test, replace or remove a key, request a proposal, approve a versioned change set and undo |
| Sync | Accept mutations and return acknowledgments, conflicts and changes since a cursor |

## 11. Build sequence

| Phase | Deliverable | Exit test |
|---|---|---|
| 1. Horizon prototype | Final assets, tokens, Welcome, authentication mockups, Today, detail screens and editor with local fixtures | Walk through signup, enter a name, add a goal and check it off on a phone-width preview. Verify the static bundle launches in Capacitor. |
| 2. Web core | Real accounts, Neon migrations, guarded API, daily and scheduled tasks, Today, Calendar, monthly archive | Two accounts see only their own data. Reload and month rollover preserve completions. Web MVP ready. |
| 3. Area planners | Independent meals and workouts, focus, private journal, semester priorities, DSA, clients and payments | Complete one real workflow per area and verify linked items count once. |
| 4. Offline and Android | Local stores, sync queue, permission screens, actionable reminders, biometric lock | Save offline, restart, complete from a reminder, reconnect and verify one completion. |
| 5. Gemini | Per-account key settings, tool permissions, proposals, conflict checks and undo | Approve and reverse a multi-task change. Invalid keys and network failures leave manual features available. |
| 6. Release | Accessibility, performance, privacy review, export, account deletion, upgrade tests and signed personal APK | Install on the target phone, complete the release checklist and verify upgrade without losing history. Prepare AAB only for store distribution. |

## 12. Release checklist

- [ ] **Onboarding** — New account enters a name once. Existing accounts return to Today. Recovery and expired sessions are handled.
- [ ] **Horizon** — Match the third concept. Check small screens, long names, enlarged type, keyboard, TalkBack, contrast and safe areas.
- [ ] **Planning** — Both checklists are actionable. Add, edit, skip, undo, pause and reschedule work from the correct date. DSA appears first without displacing a fixed appointment.
- [ ] **History** — Test empty months, leap day, December to January rollover, time-zone changes, late corrections and edits to a routine with past completions.
- [ ] **Areas** — Verify independent food and exercise plans, private focus entries, syllabus capacity warnings, DSA revision and partial payments.
- [ ] **Privacy** — Test account switching, unauthorized record access, stale sessions and export. Confirm no database secrets or raw Gemini keys in the client bundle, logs or backups.
- [ ] **AI** — Test missing and invalid keys, conflicting instructions, canceled previews, duplicate approvals, expired previews and undo. No changes before approval.
- [ ] **Android** — Test permission denial, quiet hours, approximate alarms, reboot, battery saving, snooze, duplicate taps, offline launch and logout cleanup.
- [ ] **Sync** — Simulate two devices editing the same task, an interrupted payment upload and repeated retries. Verify no lost payments or duplicate goals.
- [ ] **Recovery** — Verify account export, deletion, protected backup restoration and migration from an earlier build.

## 13. Implementation references

- [Selected Horizon concept, rightmost screen](./KAIRO-dashboard-concepts.png)
- [Earlier flow and worked examples](./WEBAPP-FLOW.md)
- [Next.js static exports](https://nextjs.org/docs/app/guides/static-exports) for the packaged web client
- [Capacitor local notifications](https://capacitorjs.com/docs/apis/local-notifications) for permission, timing and scheduling behavior
- [Android Keystore](https://developer.android.com/privacy-and-security/keystore) for device-side encryption material
- [Neon connection guide](https://neon.com/docs/connect/connect-from-any-app) for backend database access
- [Gemini API key guidance](https://aistudio.google.com/docs/api-key) for credential handling
