# KAIRO · Horizon revision brief

Implement this revision in the existing KAIRO project. Deliver a working web client and updated Capacitor assets, with changes deployed to the linked Neon Function. Preserve current users, routines, task IDs, authentication, date handling, revision checks, live updates and the original sunrise landscape. Do not reset the database or replace the app with a mockup.

## 1 · Identity and page hierarchy

- Use the existing slanted K as the first letter of the wordmark. Follow it with smaller “airo” in the same baseline group. Screen readers announce “KAIRO” once. Apply to Welcome, onboarding and signed-in pages.
- On Today keep the profile button, personal greeting, local day and date, progress percentage, done/total count and landscape. Give the score a visible “Today's progress” label. The only lists here are Today's goals and Scheduled. Keep outstanding overdue tasks in Scheduled. Do not show area tiles on Today, including desktop.
- Keep four destinations. Use Today, Life areas, Calendar and Progress. Place the four tiles in Life areas only. On each area detail page, left-align the back action and “All areas”. Give areas concise descriptive headings. Keep the week and date on Calendar. Provide an independent analytics header on Progress.
- In every dialog provide a visible, sticky top-right X with an accessible name, keyboard dismissal and generous hit target. Avoid accidental commits on dismissal.

## 2 · Profile and appearance

- Let the signed-in user change their name, theme, avatar and Gemini connection. Present at least three coherent palettes including original Horizon, with background, accent, selected state and landscape treatments. Persist choices per user and restore after reload. Old profiles fall back to Horizon and the initial.
- Offer illustrated or Material-style glyph avatars and a photo option. Support JPEG, PNG and WebP. After choosing a file show a square viewport with drag to pan, keyboard position controls and a zoom slider. Keep all edges covered. Allow Cancel and Use crop, then Save profile. Convert the selected square only to a small square image locally. Never upload the original. Display the crop in the circular header avatar. Allow replacing and reverting to the initial.
- Do not mix private Gemini credentials with the planner JSON, avatar or local storage.

## 3 · Areas, custom sections and editor

- Keep Health & physical, Mental & spiritual, Academics & skills and Financial & soft skills. Retain every default section including Workout, Meal, Focus, Quiet time, Reflection, DSA, Semester 2, Communication, Editing, Payment, Outreach and Soft skills.
- Add a distinct + New section action to each area. Trim names and prevent case-insensitive duplicates inside the same area. Allow the same name in different areas. Show empty sections immediately. Each section has its own add-goal action.
- When adding from a section, inherit the area and section. Show the section as context without a redundant Area dropdown. When launching from Today or Calendar, use one grouped section selector. Keep repeating and single-date schedules, weekdays and start time. For client work provide a dedicated client field. Support duration in minutes, relevant notes, useful placeholders and a clearly labeled save action. Surface saved timing and client context on task rows.
- Preserve past completions when a recurring schedule changes. Prioritize DSA in daily goals. Show meaningful empty states and allow corrections.

## 4 · Progress

Use actual planner occurrences. No duplicate calendar grid. Show lifetime completed count, scheduled and recurring breakdown, selected week's total and seven labeled daily bars with completed/planned counts including zero days. Navigate across weeks in both directions up to the current week. Drill into day totals. Group closed days and today's live results by year and calendar month. Show week breakdowns within month records, splitting any week crossing a month boundary. A month is not exactly 28 days. Preserve days 29–31, leap days and partial weeks. Exclude future days and rest days from completion rates. Recompute on undo, edit or live update. Keep source history. Render recent records first with access to older years.

## 5 · Personal Gemini assistant

- Replace the title-only interaction with an accessible prompt composer, examples and a direct settings action. Use a personal Gemini key instead of requiring Neon AI credits. Provide test-and-save, connection status, masked suffix, replace and remove. Explain exactly which app data will be sent. Disable saving credentials in sample mode.
- Authenticate on the backend, bind encrypted secrets to the verified user, keep the encryption key separate from the database, and never log or return raw credentials. Check current Google model availability and support one of the user's compatible stable Gemini Flash models.
- Use the local day, time zone, existing sections, active goals and schedules to interpret plain-language instructions. Support multiple creates, scheduling, edits, rescheduling, completion, and explicit new sections. Match custom sections before inventing another one. Ask for clarification on ambiguity. Preserve existing commitments and surface conflicts before writing. Do not send private notes, photos or secrets as prompt context.
- Validate the model response. Never execute code or SQL from the model. Present a readable preview with dates, times, recurrence, section, client and duration. Require deliberate Apply. Reject stale revisions. Offer Cancel and Undo. Failed requests must leave the planner intact. Manual entry stays available without a key.

## 6 · Interaction design and acceptance

Keep the Horizon illustration and dark navy visual hierarchy. Introduce subtle edge highlights, layered elevation, icon depth and spring-like press feedback. Modernize the navigation with a floating shape and animated active surface. Keep readable labels. Honor reduced motion, keyboard focus, device safe areas, large names and phone widths. Do not obscure checkboxes or form fields with floating controls.

Test a legacy account and a new account, restoring preferences and custom sections after reload. Check avatar crop and cancel, all four section entry points, monthly boundaries, daily completion and undo, profile key lifecycle and assistant preview validation. Run the production build, sync Android, and check responsive layouts. Report which external services were live-tested and which still require credentials or a device.
