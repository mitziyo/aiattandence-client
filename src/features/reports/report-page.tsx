'use client';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Download, ArrowLeft, Check, FileCheck2 } from 'lucide-react';
import { api, ApiError } from '@/lib/api/client';
import { Shell } from '@/components/shell';
import { Kpis, WeeklyChart, Roster, Privacy } from '@/components/panels';
import { SessionError } from '@/features/attendance/dashboard';
export function ReportPage({ id, mode }: { id: string; mode: string }) {
  const session = useQuery({
    queryKey: ['session', id],
    queryFn: () => api.session(id),
    retry: false,
  });
  const report = useQuery({
    queryKey: ['report', id],
    queryFn: () => api.report(id),
    enabled: session.data?.snapshot.state === 'FINALIZED',
    retry: false,
  });
  const error = session.error || report.error;
  const active =
    session.data?.snapshot.state === 'ACTIVE' ||
    (report.error instanceof ApiError && report.error.status === 409);
  return (
    <Shell
      sessionId={id}
      title="출석 보고서"
      description="오늘의 출석 기록을 정리하고, 다음 수업을 준비하세요."
      mode={mode}
    >
      {active ? (
        <section className="panel state-panel">
          <FileCheck2 size={38} />
          <h2>아직 출석이 진행 중입니다</h2>
          <p>실시간 출석 화면에서 출석을 확정하면 최종 보고서가 준비됩니다.</p>
          <Link href={`/attendance/live/${id}`} className="button primary">
            <ArrowLeft size={16} />
            실시간 출석으로 돌아가기
          </Link>
        </section>
      ) : error ? (
        <SessionError
          error={error}
          retry={() => {
            void session.refetch();
            void report.refetch();
          }}
        />
      ) : report.data ? (
        <>
          <div className="report-banner">
            <div>
              <span className="report-check">
                <Check size={23} />
              </span>
              <div>
                <h2>출석 기록 확정 완료</h2>
                <p>컴퓨터 비전 · A반 / 가상 데이터 세션</p>
              </div>
            </div>
            <a
              className="button primary"
              href={`/api/v1/demo/sessions/${encodeURIComponent(id)}/report.csv`}
              download
            >
              <Download size={17} />
              CSV 다운로드
            </a>
          </div>
          <Kpis snapshot={report.data.snapshot} />
          <div className="report-grid">
            <Roster snapshot={report.data.snapshot} />
            <div className="report-side">
              <WeeklyChart history={report.data.history} />
              <Privacy />
            </div>
          </div>
          <Link className="back-link" href={`/attendance/live/${id}`}>
            <ArrowLeft size={16} />
            데모 영상 다시보기
          </Link>
        </>
      ) : (
        <div role="status" className="panel state-panel">
          <span className="spinner" />
          <p>출석 보고서를 불러오고 있습니다…</p>
        </div>
      )}
    </Shell>
  );
}
