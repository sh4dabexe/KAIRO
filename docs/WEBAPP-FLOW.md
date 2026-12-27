# KAIRO · Web app proposal

## Navigation

Use four mobile tabs — Today, Areas, Calendar and Progress. On desktop, show the same links in a sidebar. The profile opens Settings. A floating chat button stays above the bottom navigation. Show four compact area shortcuts on Today so every plan is one tap away.

```mermaid
flowchart TD
    Start[Welcome] --> Signup[Sign up] --> Name[Enter a display name]
    Name --> Home[Today]
    Start --> Login[Log in] --> Home
    Home --> Areas[Four area shortcuts]
    Areas --> H[Health and physical]
    Areas --> M[Mental and spiritual]
    Areas --> A[Academics and skills]
    Areas --> F[Financial and soft skills]
    H & M & A & F --> Plan[Create or edit a plan]
    Chat[Assistant on any page] --> Preview[Review suggested changes]
    Preview -->|Confirm| Plan
    Plan --> When{When is it due?}
    When -->|Repeats| Daily[Daily goals on selected days]
    When -->|Specific date| Calendar[Calendar]
    When -->|Undecided| Later[Keep in area backlog]
    Later -->|Choose date| Calendar
    Calendar -->|Due today| Scheduled[Scheduled goals]
    Daily & Scheduled --> Check[Check off on Today]
    Check --> History[Completion history]
    History --> Month[Monthly record by year and month]
    Month --> Review[Review and adjust plans]
```

## Example Today screen

All entries are illustrative. Start with an empty plan and offer examples the user can opt into.

```text
Today                                     Profile
Wednesday, 6 January                     + Add

NEXT UP     08:00  DSA · Two pointers     Start

[ Health ] [ Mind ] [ Academics ] [ Finance ]

Daily goals                              1 of 3
[x] 07:30  Quiet time · 5 min
[ ] 08:00  DSA · Two pointers
[ ] 18:00  Exercise

Scheduled goals                          0 of 2
[ ] 14:00  Semester 2 · Finish unit 1
[ ] 17:00  Client A · Send first cut

Tomorrow  →                               Chat
Today       Areas       Calendar       Progress
```

Next up references a checklist item. Completing it anywhere updates every view. Prefer DSA for the first open study block. Flag conflicts with fixed appointments and client deadlines before moving anything.

## Inside each area

| Area | Plans | What the user can enter |
|---|---|---|
| Health and physical | Exercise and meals have separate schedules | Exercise, sets, reps or duration, weekdays and time. Meal, food type, quantity, unit and time. |
| Mental and spiritual | Quiet time, reflection and focus sessions | Activity, duration, optional reminder and private note. A focus view shows one task and a timer. |
| Academics and skills | Semester 2, DSA and communication practice | Subject, unit, topic, priority, estimated sessions, target date and revision date. DSA has a dedicated practice queue. |
| Financial and soft skills | Editing clients, income and client communication | Client, project, deliverable, deadline, fee, currency, payment status and next follow-up. |

Communication practice can be linked to client work. A mock pitch should count once. Sending a final edit marks delivery complete. Income counts only when the payment is marked received.

## Worked flows

1. **Semester planning.** Enter the semester start and exam dates. Add syllabus topics by subject. Set a finish target before exams and reserve revision time. Compare required sessions with available slots. If there are 18 sessions and 12 slots, flag the six-session gap before scheduling. Keep DSA practice protected unless the user chooses to move it.
2. **Daily routine.** Create a recurring DSA block and choose its weekdays. The next topic fills the block. A missed session stays in history. The topic stays at the front of the queue without creating duplicate tasks tomorrow.
3. **Client work.** Add a client and delivery date. Work backward to draft, feedback, revision and delivery. Show each milestone on its own date. Keep overdue items visible for completion or rescheduling.
4. **Low-energy day.** Select a single next action. Hide other tasks until the user exits focus mode. Offer a shorter session without changing the original routine or silently marking it done.

## Monthly record

Store one record per user and local calendar month, such as 2027-01. Include a day-by-day grid and per-area totals. Count only occurrences due so far. Exclude future dates and planned rest days. Show skipped and missed occurrences separately. A routine edit takes effect from the selected date forward. Preserve earlier history. Recalculate a past month if a completion is corrected.

Keep measures separate. For example, 16 of 20 planned DSA sessions is 80% consistency. Completing 6 of 10 syllabus topics is 60% coverage. Neither number indicates money received or deadlines met. Show scheduled work completed on time, late and outstanding separately.

## Assistant and data

Settings → Gemini API key → Test connection → Save or remove. The display name personalizes the interface. Add account authentication before syncing personal records. Keep database credentials and encrypted user keys on the server. The web app and later Capacitor client use the same authenticated API backed by Neon Postgres.

Give the assistant app actions for reading relevant plans, finding available time, drafting changes and applying approved edits. Keep private reflections out of the default context. Show conflicts, dates, recurrence and affected tasks before a write. Ask for missing details when the instruction is ambiguous. Offer undo. Manual planning works without a Gemini key.

Suggested data model — profiles, areas, plans, tasks, recurrence rules, dated occurrences, completion events, subjects, topics, clients, projects, payments and month summaries. A unique task and occurrence date/time pair prevents duplicate scheduled entries.

## Build order

1. Name entry, Today, four areas, add/edit, recurrence, calendar and completion history.
2. Monthly records, subject priorities, client milestones, payment tracking and focus mode.
3. Gemini settings, assistant previews, conflict handling and undo.
4. Capacitor packaging, Android reminders and offline sync testing.
