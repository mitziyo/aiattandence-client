import type { Snapshot } from '@/lib/api/schemas';
// One writer per mounted session. Playback can move backward; the reached watermark cannot.
export class ProgressQueue {
  private reached: number;
  private saved: number;
  private lastWrite = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private inFlight: Promise<void> | null = null;
  private paused = false;
  private disposed = false;
  private stopped = false;
  constructor(
    cursor: number,
    private advance: (ms: number) => Promise<Snapshot>,
    private commit: (s: Snapshot) => void,
    private fail: (e: unknown) => void,
  ) {
    this.reached = cursor;
    this.saved = cursor;
  }
  record(ms: number) {
    if (this.disposed || this.stopped) return;
    this.reached = Math.max(this.reached, Math.floor(ms));
    this.schedule();
  }
  private schedule() {
    if (
      this.paused ||
      this.disposed ||
      this.stopped ||
      this.timer ||
      this.inFlight ||
      this.reached <= this.saved
    )
      return;
    this.timer = setTimeout(
      () => {
        this.timer = undefined;
        void this.send()
          .then(() => this.schedule())
          .catch(this.fail);
      },
      Math.max(0, 500 - (Date.now() - this.lastWrite)),
    );
  }
  private async send() {
    if (this.inFlight) {
      await this.inFlight;
      return;
    }
    if (this.disposed || this.stopped || this.reached <= this.saved) return;
    const target = this.reached;
    this.lastWrite = Date.now();
    this.inFlight = this.advance(target).then((s) => {
      if (!this.disposed) {
        if (s.state === 'ACTIVE' && s.cursorMs < target) {
          throw new Error('서버가 재생 위치를 저장하지 못했습니다. 다시 동기화해 주세요.');
        }
        this.saved = Math.max(this.saved, s.cursorMs);
        this.commit(s);
        if (s.state === 'FINALIZED') this.stopped = true;
      }
    });
    try {
      await this.inFlight;
    } finally {
      this.inFlight = null;
    }
  }
  async flush(ended = false) {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = undefined;
    }
    if (this.inFlight) await this.inFlight;
    while (!this.disposed && !this.stopped && this.reached > this.saved) {
      const delay = 500 - (Date.now() - this.lastWrite);
      if (!ended && delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
      await this.send();
    }
  }
  async run(action: () => Promise<Snapshot>) {
    if (this.paused) throw new Error('다른 요청을 처리 중입니다.');
    this.paused = true;
    try {
      await this.flush();
      if (this.disposed) return;
      const operation = action().then((snapshot) => {
        if (!this.disposed) {
          this.commit(snapshot);
          if (snapshot.state === 'FINALIZED') this.stopped = true;
        }
        return snapshot;
      });
      // Ended events may request a flush while a review/finalize request is pending.
      const pending = operation.then(() => {});
      this.inFlight = pending;
      try {
        return await operation;
      } finally {
        // Observe both derived promises, including rejected review/finalize requests.
        await pending.catch(() => {});
        if (this.inFlight === pending) this.inFlight = null;
      }
    } finally {
      this.paused = false;
      this.schedule();
    }
  }
  stop() {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
  }
  reconcile(snapshot: Snapshot) {
    if (this.disposed) return;
    this.saved = Math.max(this.saved, snapshot.cursorMs);
    this.reached = Math.max(this.reached, this.saved);
    this.stopped = snapshot.state === 'FINALIZED';
    this.schedule();
  }
  dispose() {
    this.disposed = true;
    if (this.timer) clearTimeout(this.timer);
  }
}
