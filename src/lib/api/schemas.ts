import { z } from 'zod';
export const statusSchema = z.enum(['PENDING', 'PRESENT', 'LATE', 'ABSENT']);
const ms = z.number().int().nonnegative();
const rate = z.number().min(0).max(1).nullable();
const boxSchema = z
  .object({
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    width: z.number().positive().max(1),
    height: z.number().positive().max(1),
    state: z.enum(['MATCHED', 'UNKNOWN', 'REVIEW']),
    studentCode: z.string().nullable(),
  })
  .refine(
    (b) =>
      b.x + b.width <= 1 &&
      b.y + b.height <= 1 &&
      (b.state === 'MATCHED' ? b.studentCode !== null : b.studentCode === null),
  );
export const snapshotSchema = z.object({
  state: z.enum(['ACTIVE', 'FINALIZED']),
  cursorMs: ms,
  rows: z.array(
    z.object({
      studentId: z.string(),
      studentCode: z.string(),
      status: statusSchema,
      firstSeenAt: z.iso.datetime().nullable(),
    }),
  ),
  reviews: z.array(
    z.object({ id: z.string(), tMs: ms, state: z.enum(['OPEN', 'CONFIRMED', 'DISMISSED']) }),
  ),
  summary: z.object({ present: ms, late: ms, absent: ms, pending: ms, attendanceRate: rate }),
});
export const sessionSchema = z.object({
  sessionId: z.string(),
  videoUrl: z.string().min(1),
  durationMs: ms.positive(),
  overlays: z.array(z.object({ tMs: ms, boxes: z.array(boxSchema) })),
  snapshot: snapshotSchema,
});
export const reportSchema = z.object({
  snapshot: snapshotSchema,
  history: z.array(z.object({ date: z.iso.date(), attendanceRate: rate })),
});
export const advanceSchema = z.object({ throughMs: ms }).strict();
export const resolveSchema = z.discriminatedUnion('decision', [
  z.object({ decision: z.literal('DISMISS') }).strict(),
  z
    .object({
      decision: z.literal('CONFIRM'),
      studentId: z.string().min(1),
      status: z.enum(['PRESENT', 'LATE']),
    })
    .strict(),
]);
export type Session = z.infer<typeof sessionSchema>;
export type Snapshot = z.infer<typeof snapshotSchema>;
export type Overlay = Session['overlays'][number];
export type Resolution = z.infer<typeof resolveSchema>;
export type Report = z.infer<typeof reportSchema>;
