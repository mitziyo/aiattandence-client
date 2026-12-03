import type { Session, Snapshot, Report } from './schemas';
import { advanceSchema, resolveSchema } from './schemas';
import { z } from 'zod';
type Entry = { session: Session; created: number; key: string };
const globalStore = globalThis as unknown as { attendanceFixtures?: Map<string, Entry> };
const store: Map<string, Entry> = (globalStore.attendanceFixtures ??= new Map<string, Entry>());
export const sampleHistory: Report['history'] = [
  { date: '2026-11-23', attendanceRate: 0.875 },
  { date: '2026-11-24', attendanceRate: 1 },
  { date: '2026-11-25', attendanceRate: 0.75 },
  { date: '2026-11-26', attendanceRate: 0.875 },
  { date: '2026-11-27', attendanceRate: 0.875 },
];
export function summarize(s: Snapshot) {
  const count = (status: string) => s.rows.filter((r) => r.status === status).length;
  s.summary = {
    present: count('PRESENT'),
    late: count('LATE'),
    absent: count('ABSENT'),
    pending: count('PENDING'),
    attendanceRate: s.rows.length ? (count('PRESENT') + count('LATE')) / s.rows.length : null,
  };
}
export function error(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status });
}
export async function fixture(request: Request, path: string[]) {
  const method = request.method;
  for (const [id, entry] of store) if (Date.now() - entry.created > 86400000) store.delete(id);
  if (path.length === 2 && method === 'POST') {
    const key = request.headers.get('Idempotency-Key');
    if (!z.uuid().safeParse(key).success)
      return error(400, 'INVALID_KEY', '유효한 Idempotency-Key가 필요합니다.');
    const existing = [...store.values()].find((e) => e.key === key);
    if (existing) return Response.json(existing.session, { status: 201 });
    const sessionId = crypto.randomUUID();
    const snapshot: Snapshot = {
      state: 'ACTIVE',
      cursorMs: 0,
      rows: Array.from({ length: 8 }, (_, i) => ({
        studentId: `student-${i + 1}`,
        studentCode: `STU-${String(i + 1).padStart(3, '0')}`,
        status: 'PENDING',
        firstSeenAt: null,
      })),
      reviews: [],
      summary: { present: 0, late: 0, absent: 0, pending: 8, attendanceRate: 0 },
    };
    const overlays: Session['overlays'] = Array.from({ length: 81 }, (_, i) => ({
      tMs: i * 250,
      boxes:
        i < 8
          ? []
          : [0, 1, 2, 3, 4, 5]
              .filter((n) => i * 250 >= (n < 4 ? 2000 + n * 1800 : 11000 + (n - 4) * 2000))
              .map((n) => ({
                x: 0.125 + (n % 3) * 0.31,
                y: n < 3 ? 0.31 : 0.59,
                width: 0.105,
                height: 0.15,
                state: n === 5 ? ('REVIEW' as const) : ('MATCHED' as const),
                studentCode: n === 5 ? null : `STU-${String(n + 1).padStart(3, '0')}`,
              })),
    }));
    const session: Session = {
      sessionId,
      videoUrl: process.env.DEMO_VIDEO_URL || '/demo-classroom.webm',
      durationMs: 20000,
      overlays,
      snapshot,
    };
    store.set(sessionId, { session, created: Date.now(), key: key! });
    return Response.json(session, { status: 201 });
  }
  const entry = store.get(path[2]);
  if (!entry)
    return error(
      410,
      'SESSION_EXPIRED',
      '세션이 만료되었거나 존재하지 않습니다. 새 데모를 시작해 주세요.',
    );
  const s = entry.session.snapshot;
  if (path.length === 3 && method === 'GET') return Response.json(entry.session);
  if (path[3] === 'report' || path[3] === 'report.csv') {
    if (method !== 'GET') return error(405, 'METHOD', '지원하지 않는 요청입니다.');
    if (s.state !== 'FINALIZED')
      return error(409, 'NOT_FINALIZED', '출석을 확정한 후 보고서를 볼 수 있습니다.');
    if (path[3] === 'report.csv') {
      const csv =
        '\uFEFF학생 코드,상태,최초 인식 시간 (UTC)\r\n' +
        s.rows
          .map(
            (r) =>
              `${r.studentCode},${{ PRESENT: '출석', LATE: '지각', ABSENT: '결석', PENDING: '미확인' }[r.status]},${r.firstSeenAt ?? ''}`,
          )
          .join('\r\n');
      return new Response(csv, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="attendance-report.csv"',
        },
      });
    }
    return Response.json({ snapshot: s, history: sampleHistory });
  }
  if (method !== 'POST') return error(405, 'METHOD', '지원하지 않는 요청입니다.');
  if (s.state === 'FINALIZED')
    return error(409, 'FINALIZED', '이미 확정된 세션입니다. 최신 상태를 불러옵니다.');
  if (path[3] === 'advance') {
    const body = advanceSchema.parse(await request.json());
    s.cursorMs = Math.min(entry.session.durationMs, Math.max(s.cursorMs, body.throughMs));
    [2000, 3800, 5600, 7400, 11000, 16000].forEach((time, i) => {
      const r = s.rows[i];
      if (s.cursorMs >= time && r.status === 'PENDING') {
        r.status = i < 4 ? 'PRESENT' : 'LATE';
        r.firstSeenAt = new Date(entry.created + time).toISOString();
      }
    });
    if (s.cursorMs >= 13000 && !s.reviews.length)
      s.reviews.push({ id: 'review-1', tMs: 13000, state: 'OPEN' });
  } else if (path[3] === 'reviews' && path[5] === 'resolve') {
    const body = resolveSchema.parse(await request.json());
    const review = s.reviews.find((r) => r.id === path[4]);
    if (!review || review.state !== 'OPEN')
      return error(409, 'REVIEW_CLOSED', '이미 처리된 검토입니다.');
    if (body.decision === 'CONFIRM') {
      const row = s.rows.find((r) => r.studentId === body.studentId);
      if (!row) return error(400, 'STUDENT', '명단에 있는 학생을 선택해 주세요.');
      row.status = body.status;
      row.firstSeenAt ??= new Date(entry.created + review.tMs).toISOString();
      review.state = 'CONFIRMED';
    } else review.state = 'DISMISSED';
  } else if (path[3] === 'finalize') {
    s.state = 'FINALIZED';
    s.rows.forEach((r) => {
      if (r.status === 'PENDING') r.status = 'ABSENT';
    });
    s.reviews.forEach((r) => {
      if (r.state === 'OPEN') r.state = 'DISMISSED';
    });
  } else return error(404, 'NOT_FOUND', '요청한 경로를 찾을 수 없습니다.');
  summarize(s);
  return Response.json(s);
}
