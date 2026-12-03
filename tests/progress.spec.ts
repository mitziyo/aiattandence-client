import { test, expect } from '@playwright/test';
import { ProgressQueue } from '../src/features/attendance/progress-queue';
import { closestOverlay } from '../src/features/attendance/video-player';
import type { Snapshot } from '../src/lib/api/schemas';
function snapshot(cursorMs: number): Snapshot {
  return {
    state: 'ACTIVE',
    cursorMs,
    rows: [],
    reviews: [],
    summary: { present: 0, late: 0, absent: 0, pending: 0, attendanceRate: null },
  };
}
test('coalesces to largest reached offset, serializes writes and flushes before actions', async () => {
  const writes: number[] = [];
  let concurrent = 0,
    max = 0;
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const queue = new ProgressQueue(
    0,
    async (ms) => {
      writes.push(ms);
      max = Math.max(max, ++concurrent);
      if (writes.length === 1) await gate;
      concurrent--;
      return snapshot(ms);
    },
    () => {},
    () => {},
  );
  queue.record(1000);
  await expect.poll(() => writes.length).toBe(1);
  queue.record(4000);
  queue.record(2000);
  queue.record(9000);
  const action = queue.run(async () => {
    expect(writes).toEqual([1000, 9000]);
    return { ...snapshot(9000), state: 'FINALIZED' };
  });
  release();
  await action;
  expect(max).toBe(1);
  queue.record(12000);
  await queue.flush();
  expect(writes).toEqual([1000, 9000]);
  queue.dispose();
});
test('disposed queue ignores obsolete responses', async () => {
  let release: (s: Snapshot) => void = () => {};
  const result = new Promise<Snapshot>((r) => {
    release = r;
  });
  let commits = 0;
  const queue = new ProgressQueue(
    0,
    () => result,
    () => {
      commits++;
    },
    () => {},
  );
  queue.record(8000);
  const flush = queue.flush();
  queue.dispose();
  release(snapshot(8000));
  await flush;
  expect(commits).toBe(0);
});
test('ended flush waits for review mutation and finalization flush honors reached progress', async () => {
  let release: (value: Snapshot) => void = () => {};
  const review = new Promise<Snapshot>((resolve) => {
    release = resolve;
  });
  const writes: number[] = [];
  const queue = new ProgressQueue(
    0,
    async (ms) => {
      writes.push(ms);
      return snapshot(ms);
    },
    () => {},
    () => {},
  );
  const operation = queue.run(() => review);
  await new Promise((resolve) => setTimeout(resolve, 0));
  queue.record(19000);
  const ended = queue.flush(true);
  expect(writes).toEqual([]);
  release(snapshot(0));
  await Promise.all([operation, ended]);
  expect(writes).toEqual([19000]);
  queue.dispose();
});
test('closest annotation clears gaps and chooses nearest frame within 250 ms', () => {
  const frames = [
    { tMs: 1000, boxes: [] },
    { tMs: 2000, boxes: [] },
  ];
  expect(closestOverlay(frames, 1200)?.tMs).toBe(1000);
  expect(closestOverlay(frames, 1500)).toBeNull();
  expect(closestOverlay(frames, 1800)?.tMs).toBe(2000);
  expect(closestOverlay([], 0)).toBeNull();
});
