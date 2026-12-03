Act as the senior frontend engineer responsible for delivering AI Attendance
(에이아이 어텐던스), a Korean-language computer vision portfolio project.
Implement it from repository inspection through browser verification and
deployment setup. Produce working code, not just a plan.

INPUTS AND STACK

Use the attached live-attendance dashboard as the primary UI reference.
Use the overview and architecture slides to understand the project and
explain the workflow. Read AGENTS.md, inspect the repo, and reuse compatible
conventions. For a greenfield repo, use Next.js App Router, strict TypeScript,
Tailwind CSS, accessible UI primitives, TanStack Query, Zod, and Playwright.

Suggested structure:
src/app/                     Routes, layouts, and route handlers
src/features/overview/       Project landing and demo launch
src/features/attendance/     Video, overlay, playback sync, roster, reviews
src/features/reports/        Summary, history, accessible chart, CSV
src/lib/api/                 Transport, schemas, error mapping
src/lib/i18n/                Korean copy and formatting
public/                     Licensed branding and static assets
tests/e2e/                  Browser acceptance tests

ROUTES AND DESIGN

/ — Show the project title, one concise Korean explanation, a small
camera → recognition → attendance workflow, and a primary “데모 시작”
button. Create a session only when the visitor activates the button.
/attendance/live/[sessionId] — Main dashboard and demo controls.
/reports/[sessionId] — Finalized summary, weekly sample history, and CSV.

Use lang="ko" and a Korean-capable font such as Noto Sans KR. Recreate
the reference's broad layout using a navy sidebar, pale-blue workspace,
white panels, blue selected navigation, and green/amber/red status cues.
Keep the reference's four KPI cards, large left video panel, right-hand
roster, and lower weekly chart and privacy panels. Show a fifth pending
count as compact text while the session is active. Keep all navigation
functional and preserve the active session in route links.

At narrow widths, stack video, roster, reviews, and report widgets.
Prevent page-level horizontal scrolling. Use accessible names, visible
keyboard focus, reduced motion, status text beside color, and polite
announcements for meaningful changes. Provide a text equivalent for the
weekly chart. Use fictional student codes and initials. Preview footage
comes from the configured demo media, with an honest unavailable state.

DEMO BEHAVIOR

Create the demo using one Idempotency-Key UUID for a launch attempt.
Disable the start control while a request is pending. Reuse the key when
retrying an uncertain launch. Load session metadata, overlays, and
snapshot through GET on refresh or direct navigation.

Label the video “데모 영상”. Provide play/pause, seek, speed, fullscreen,
and overlay toggle. Handle autoplay denial with a play button. Render
timestamped annotations using the video clock. Use requestVideoFrameCallback
when available, and a timeupdate fallback. Select the closest frame
within 250 ms. Clear stale boxes and compute their positions inside the
actual source-video content rectangle with object-fit: contain. Recompute
on metadata load, resize, and fullscreen. Avoid re-rendering the whole
dashboard on every video frame.

Submit integer playback offsets to advance the demo at up to two writes
per second, plus a final flush on ended. Keep one mutation in flight and
coalesce pending progress to the largest reached offset. Flush any reached
progress before finalizing. Ignore obsolete results after changing
sessions. Forward seeking reveals all events through the selected time.
Backward seeking rewinds the video and overlay while retaining recorded
attendance. Reloading restores the saved cursor. When a session is
finalized, playback can continue as read-only replay.

Display 출석 (PRESENT), 지각 (LATE), 결석 (ABSENT), 미확인 (PENDING),
and 출석률. Show an em dash for null rates and label active-session rates
provisional. Do not hard-code screenshot numbers. Put open reviews in a
separate panel. Confirmation requires a roster student and PRESENT or
LATE. Dismissal leaves attendance unchanged. Require confirmation before
finalization and explain that remaining PENDING rows become ABSENT and
open reviews close. After success, provide a clear route to the report.

Report page: show final counts and rate, a labeled sample weekly chart,
and CSV download. For an active session, show an action back to live
attendance. For expired/unavailable sessions, allow starting a fresh demo.
Provide loading, empty, expired, network, conflict, and media-error states.

SHARED API CONTRACT

Same-origin base path /api/v1. Proxy both API and video requests and
forward Cookie, Set-Cookie, and Range semantics. Keep the upstream URL
server-side. Validate incoming JSON with Zod. Errors use:
{ error: { code: string, message: string } }

POST /demo/sessions
  Header Idempotency-Key: UUID -> 201 Session
GET /demo/sessions/{id} -> Session
POST /demo/sessions/{id}/advance { throughMs: integer } -> Snapshot
POST /demo/sessions/{id}/reviews/{reviewId}/resolve
  { decision: "CONFIRM" | "DISMISS", studentId?, status? } -> Snapshot
POST /demo/sessions/{id}/finalize -> Snapshot
GET /demo/sessions/{id}/report -> { snapshot: Snapshot, history: ReportDay[] }
GET /demo/sessions/{id}/report.csv -> text/csv

Session = { sessionId, videoUrl, durationMs, overlays: Overlay[], snapshot }
Overlay = { tMs, boxes: Box[] }
Box = { x, y, width, height, state: "MATCHED" | "UNKNOWN" | "REVIEW",
        studentCode: string | null }
Snapshot = {
  state: "ACTIVE" | "FINALIZED", cursorMs,
  rows: [{ studentId, studentCode, status, firstSeenAt }],
  reviews: [{ id, tMs, state: "OPEN" | "CONFIRMED" | "DISMISSED" }],
  summary: { present, late, absent, pending, attendanceRate }
}
ReportDay = { date: "YYYY-MM-DD", attendanceRate: number | null }

Status = PENDING | PRESENT | LATE | ABSENT. Review confirmation accepts
PRESENT or LATE. Box coordinates are normalized in source-video space.
UNKNOWN and REVIEW have null studentCode. Media times are integer
milliseconds from video start. firstSeenAt is UTC ISO 8601 or null.
Rates are fractions 0..1 or null. Display report dates in Asia/Seoul.
Reports require FINALIZED. Treat a 409 as a signal to reload server state.

IMPLEMENTATION AND VERIFICATION

1. Set up layout, routes, design tokens, DTOs, and API transport.
2. Build the dashboard with an explicitly selected fixture adapter for
   standalone frontend development.
3. Implement the playback clock, overlay, and serialized mutations.
4. Integrate the backend via the HTTP contract. Keep live backend errors
   visible. Never silently switch to the frontend fixture adapter.
5. Verify the deployed build using the same URL path as production.

Test the full flow in a browser: launch, play, visible present and late
updates, manual review, reload, finalize, and CSV download. Also verify
forward/backward seeking, overlay alignment after resize, a narrow
viewport, keyboard access, media failure, and an expired session.
Run lint, typecheck, production build, and Playwright. Record which checks
actually ran. Deliver source, .env.example, and a README with install,
local run, integrated run, deployment, and a 60-second demo walkthrough.