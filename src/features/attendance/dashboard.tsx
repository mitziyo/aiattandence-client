'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import { Check, ArrowRight, ClipboardCheck, ScanFace, RotateCcw } from 'lucide-react';
import { api, ApiError } from '@/lib/api/client';
import type { Session, Snapshot, Resolution } from '@/lib/api/schemas';
import { Shell } from '@/components/shell';
import { Kpis, Roster, WeeklyChart, Privacy } from '@/components/panels';
import { VideoPlayer } from './video-player';
import { ProgressQueue } from './progress-queue';
import { clock } from '@/lib/i18n/ko';
export function SessionError({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <section className="panel state-panel" role="alert">
      <ScanFace size={36} />
      <h2>
        {error instanceof ApiError && [404, 410].includes(error.status)
          ? '이 데모 세션은 만료되었습니다'
          : '세션을 불러오지 못했습니다'}
      </h2>
      <p>{error.message}</p>
      <div>
        <button className="button secondary" onClick={retry}>
          <RotateCcw size={16} />
          다시 시도
        </button>
        <Link className="button primary" href="/">
          새 데모 시작
          <ArrowRight size={16} />
        </Link>
      </div>
    </section>
  );
}
export function Dashboard({ id, mode }: { id: string; mode: string }) {
  const query = useQuery({
    queryKey: ['session', id],
    queryFn: () => api.session(id),
    retry: false,
  });
  return (
    <Shell
      sessionId={id}
      title="실시간 출석"
      description="교실의 흐름을 읽고, 출석을 기록합니다."
      mode={mode}
    >
      {query.isPending ? (
        <div className="panel state-panel" role="status">
          <span className="spinner" />
          <p>교실을 준비하고 있습니다…</p>
        </div>
      ) : query.error ? (
        <SessionError error={query.error} retry={() => void query.refetch()} />
      ) : (
        <LiveSession key={id} session={query.data} />
      )}
    </Shell>
  );
}
function LiveSession({ session }: { session: Session }) {
  const client = useQueryClient();
  const id = session.sessionId;
  const queue = useRef<ProgressQueue | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const commit = useCallback(
    (snapshot: Snapshot) => {
      client.setQueryData<Session>(['session', id], (old) => (old ? { ...old, snapshot } : old));
      setFailure(null);
    },
    [client, id],
  );
  const fail = useCallback(
    (e: unknown) => {
      setFailure(e instanceof Error ? e.message : '저장하지 못했습니다. 다시 시도해 주세요.');
      if (e instanceof ApiError && e.status === 409) {
        const currentQueue = queue.current;
        currentQueue?.stop();
        void client
          .fetchQuery({ queryKey: ['session', id], queryFn: () => api.session(id) })
          .then((latest) => {
            if (queue.current === currentQueue) currentQueue?.reconcile(latest.snapshot);
          })
          .catch(() => setFailure('최신 상태를 불러오지 못했습니다. 다시 동기화해 주세요.'));
      }
    },
    [client, id],
  );
  const initialSnapshot = useRef(session.snapshot);
  useEffect(() => {
    const initial = initialSnapshot.current;
    const q = new ProgressQueue(initial.cursorMs, (ms) => api.advance(id, ms), commit, fail);
    queue.current = q;
    if (initial.state === 'FINALIZED') q.stop();
    return () => {
      q.dispose();
      queue.current = null;
    };
  }, [id, commit, fail]);
  const onProgress = useCallback((ms: number) => queue.current?.record(ms), []);
  const onEnded = useCallback(() => {
    void queue.current?.flush(true).catch(fail);
  }, [fail]);
  async function act(action: () => Promise<Snapshot>) {
    setBusy(true);
    try {
      await queue.current?.run(action);
      setConfirm(false);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  const snapshot = session.snapshot;
  const open = snapshot.reviews.filter((r) => r.state === 'OPEN');
  return (
    <>
      <Kpis snapshot={snapshot} />
      <div className="sr-only" role="status" aria-live="polite">
        출석 {snapshot.summary.present}명, 지각 {snapshot.summary.late}명, 미확인{' '}
        {snapshot.summary.pending}명. 검토 대기 {open.length}건.
      </div>
      {failure && (
        <div className="error-banner" role="alert">
          {failure}
          <button
            onClick={() => {
              const currentQueue = queue.current;
              void client
                .fetchQuery({ queryKey: ['session', id], queryFn: () => api.session(id) })
                .then((latest) => {
                  if (queue.current === currentQueue) {
                    currentQueue?.reconcile(latest.snapshot);
                    setFailure(null);
                    return currentQueue?.flush();
                  }
                })
                .catch(fail);
            }}
          >
            다시 동기화
          </button>
        </div>
      )}
      <div className="live-grid">
        <VideoPlayer
          session={session}
          onProgress={onProgress}
          onEnded={onEnded}
          pauseRequested={confirm || busy}
        />
        <Roster snapshot={snapshot} />
      </div>
      <section className={`panel reviews ${open.length ? 'has-reviews' : ''}`}>
        <div className="panel-heading">
          <div>
            <h2>
              <ScanFace size={19} />
              수동 검토 <span className="count-badge">{open.length}</span>
            </h2>
            <p>불확실한 인식 결과는 관리자가 직접 확인합니다.</p>
          </div>
          {!open.length && (
            <span className="review-clear">
              <Check size={14} />
              대기 중인 검토 없음
            </span>
          )}
        </div>
        {open.map((review) => (
          <ReviewForm
            key={review.id}
            review={review}
            snapshot={snapshot}
            busy={busy}
            onResolve={(body) => void act(() => api.resolve(id, review.id, body))}
          />
        ))}
        {!open.length && (
          <p className="review-empty">
            {snapshot.state === 'FINALIZED'
              ? '모든 검토가 종료되었습니다.'
              : snapshot.reviews.length
                ? '검토가 모두 처리되었습니다.'
                : `영상 ${clock(session.overlays.find(frame => frame.boxes.some(box => box.state === 'REVIEW'))?.tMs ?? 0)}에서 검토 예시가 나타납니다.`}
          </p>
        )}
      </section>
      <div className="lower-grid">
        <WeeklyChart />
        <Privacy />
      </div>
      <section className="finalize-bar">
        <div>
          <span className="finalize-icon">
            <ClipboardCheck size={23} />
          </span>
          <div>
            <h2>
              {snapshot.state === 'FINALIZED'
                ? '출석 기록이 확정되었습니다'
                : '확인이 끝났다면 출석을 확정하세요'}
            </h2>
            <p>
              {snapshot.state === 'FINALIZED'
                ? '보고서에서 최종 결과를 확인하고 CSV로 내려받으세요.'
                : '미확인 학생은 결석으로 처리되며, 이후에는 변경할 수 없습니다.'}
            </p>
          </div>
        </div>
        {snapshot.state === 'FINALIZED' ? (
          <Link href={`/reports/${id}`} className="button primary">
            출석 보고서 보기
            <ArrowRight size={17} />
          </Link>
        ) : (
          <AlertDialog.Root open={confirm} onOpenChange={setConfirm}>
            <AlertDialog.Trigger asChild>
              <button className="button primary" disabled={busy}>
                <Check size={17} />
                출석 확정
              </button>
            </AlertDialog.Trigger>
            <AlertDialog.Portal>
              <AlertDialog.Overlay className="dialog-overlay" />
              <AlertDialog.Content className="dialog-content">
                <span className="dialog-icon">
                  <ClipboardCheck size={28} />
                </span>
                <AlertDialog.Title>출석 기록을 확정할까요?</AlertDialog.Title>
                <AlertDialog.Description>
                  현재까지 재생한 내용을 먼저 저장합니다. 남은 미확인 {snapshot.summary.pending}명은
                  결석으로 처리되고, 열린 검토 {open.length}건은 종료됩니다. 확정한 출석 기록은
                  변경할 수 없습니다.
                </AlertDialog.Description>
                <div className="dialog-actions">
                  <AlertDialog.Cancel asChild>
                    <button className="button secondary" disabled={busy}>
                      돌아가기
                    </button>
                  </AlertDialog.Cancel>
                  <button
                    className="button primary"
                    disabled={busy}
                    onClick={() => void act(() => api.finalize(id))}
                  >
                    {busy ? '저장 및 확정 중…' : '확정하기'}
                  </button>
                </div>
                {failure && (
                  <p className="error-inline" role="alert">
                    {failure}
                  </p>
                )}
              </AlertDialog.Content>
            </AlertDialog.Portal>
          </AlertDialog.Root>
        )}
      </section>
    </>
  );
}
function ReviewForm({
  review,
  snapshot,
  busy,
  onResolve,
}: {
  review: Snapshot['reviews'][number];
  snapshot: Snapshot;
  busy: boolean;
  onResolve: (r: Resolution) => void;
}) {
  const [student, setStudent] = useState('');
  const [status, setStatus] = useState<'PRESENT' | 'LATE'>('PRESENT');
  return (
    <form
      className="review-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (student) onResolve({ decision: 'CONFIRM', studentId: student, status });
      }}
    >
      <div>
        <span className="status late">
          <i />
          검토 필요
        </span>
        <strong>{clock(review.tMs)} · 인식 결과 확인</strong>
        <small>명단의 학생과 출석 상태를 선택해 주세요.</small>
      </div>
      <label>
        학생
        <select required value={student} onChange={(e) => setStudent(e.target.value)}>
          <option value="">학생 선택</option>
          {snapshot.rows.filter((r) => r.status === 'PENDING').map((r) => (
            <option key={r.studentId} value={r.studentId}>
              {r.studentCode}
            </option>
          ))}
        </select>
      </label>
      <label>
        출석 상태
        <select value={status} onChange={(e) => setStatus(e.target.value as 'PRESENT' | 'LATE')}>
          <option value="PRESENT">출석</option>
          <option value="LATE">지각</option>
        </select>
      </label>
      <button type="submit" className="button primary small" disabled={busy || !student}>
        확인
      </button>
      <button
        type="button"
        className="button secondary small"
        disabled={busy}
        onClick={() => onResolve({ decision: 'DISMISS' })}
      >
        무시
      </button>
    </form>
  );
}
