import {
  Users,
  Clock3,
  UserX,
  ChartNoAxesCombined,
  ShieldCheck,
  LockKeyhole,
  ArrowUpRight,
  Check,
  Info,
} from 'lucide-react';
import type { Snapshot, Report } from '@/lib/api/schemas';
import { percentage, statusText, time } from '@/lib/i18n/ko';
export const historySample: Report['history'] = [
  { date: '2026-11-23', attendanceRate: 0.875 },
  { date: '2026-11-24', attendanceRate: 1 },
  { date: '2026-11-25', attendanceRate: 0.75 },
  { date: '2026-11-26', attendanceRate: 0.875 },
  { date: '2026-11-27', attendanceRate: 0.875 },
];
export function Kpis({ snapshot }: { snapshot: Snapshot }) {
  const { summary: s, state } = snapshot;
  return (
    <>
      <div className="kpi-grid">
        {[
          {
            label: '출석',
            value: s.present,
            unit: '명',
            icon: Users,
            tone: 'green',
            hint: '정상 출석 완료',
          },
          {
            label: '지각',
            value: s.late,
            unit: '명',
            icon: Clock3,
            tone: 'amber',
            hint: '수업 시작 후 입실',
          },
          {
            label: '결석',
            value: s.absent,
            unit: '명',
            icon: UserX,
            tone: 'red',
            hint: state === 'ACTIVE' ? '출석 확정 시 집계' : '미출석 학생',
          },
          {
            label: '출석률',
            value: percentage(s.attendanceRate),
            unit: '',
            icon: ChartNoAxesCombined,
            tone: 'blue',
            hint: state === 'ACTIVE' ? '진행 중 · 잠정 집계' : '최종 출석률',
          },
        ].map(({ label, value, unit, icon: Icon, tone, hint }) => (
          <section className={`kpi ${tone}`} key={label} aria-label={`${label} ${value}${unit}`}>
            <div className="kpi-top">
              <span>{label}</span>
              <span className="kpi-icon">
                <Icon size={20} />
              </span>
            </div>
            <div className="kpi-number">
              {value}
              <small>{unit}</small>
            </div>
            <div className="kpi-hint">
              {hint}
              {label === '출석률' && <ArrowUpRight size={14} />}
            </div>
          </section>
        ))}
      </div>
      <div className="session-caption">
        <span>
          등록 학생 <strong>{snapshot.rows.length}명</strong>
        </span>
        <span>
          {state === 'ACTIVE' ? (
            <>
              미확인 <strong>{s.pending}명</strong> · 재생 시간에 따라 출석이 기록됩니다.
            </>
          ) : (
            '출석 확정 완료 · 읽기 전용 다시보기'
          )}
        </span>
      </div>
    </>
  );
}
export function Roster({ snapshot }: { snapshot: Snapshot }) {
  return (
    <section className="panel roster" id="roster">
      <div className="panel-heading">
        <div>
          <h2>
            출석 기록 <span className="count-badge">{snapshot.rows.length}</span>
          </h2>
          <p>학생별 인식 및 출석 상태</p>
        </div>
        <Users size={19} className="muted" />
      </div>
      <div className="roster-columns">
        <span>학생</span>
        <span>상태</span>
        <span>인식 시간</span>
      </div>
      <div className="roster-list">
        {snapshot.rows.length === 0 ? (
          <p className="empty">등록된 학생이 없습니다.</p>
        ) : (
          snapshot.rows.map((r, i) => (
            <div className="student-row" key={r.studentId}>
              <div className="student-name">
                <span className={`student-avatar avatar-${i % 4}`}>
                  {['JK', 'SY', 'MJ', 'HW', 'JS', 'YJ', 'DH', 'SE'][i % 8]}
                </span>
                <span>
                  {r.studentCode}
                  <small>가상 학생</small>
                </span>
              </div>
              <span className={`status ${r.status.toLowerCase()}`}>
                <i />
                {statusText[r.status]}
              </span>
              <time dateTime={r.firstSeenAt ?? undefined}>{time(r.firstSeenAt)}</time>
            </div>
          ))
        )}
      </div>
      <div className="roster-foot">
        <Info size={13} />
        시간은 한국 표준시(KST) 기준입니다.
      </div>
    </section>
  );
}
export function WeeklyChart({ history = historySample }: { history?: Report['history'] }) {
  return (
    <section className="panel weekly" id="reports-preview">
      <div className="panel-heading">
        <div>
          <h2>
            주간 출석 현황 <span className="sample-badge">샘플 데이터</span>
          </h2>
          <p>한 주의 출석 흐름을 한눈에 확인하세요.</p>
        </div>
        <span className="chart-legend">
          <i />
          출석률
        </span>
      </div>
      {history.length === 0 ? (
        <p className="empty">표시할 주간 기록이 없습니다.</p>
      ) : (
        <>
          <div className="chart" aria-hidden="true">
            <div className="chart-axis">
              <span>100%</span>
              <span>75%</span>
              <span>50%</span>
              <span>25%</span>
              <span>0%</span>
            </div>
            <div className="chart-bars">
              {history.map((day, i) => (
                <div className="chart-column" key={day.date}>
                  <div className="bar-space">
                    <div
                      className={`chart-bar ${i === history.length - 1 ? 'current' : ''}`}
                      style={{ height: `${(day.attendanceRate ?? 0) * 100}%` }}
                    >
                      <span>{percentage(day.attendanceRate)}</span>
                    </div>
                  </div>
                  <span>
                    {new Intl.DateTimeFormat('ko-KR', {
                      weekday: 'short',
                      timeZone: 'Asia/Seoul',
                    }).format(new Date(`${day.date}T03:00:00Z`))}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <details className="chart-text">
            <summary>날짜별 출석률 보기</summary>
            <table>
              <caption>예시 주간 출석률 · 현재 세션과 별개인 샘플</caption>
              <thead>
                <tr>
                  <th>날짜 (KST)</th>
                  <th>출석률</th>
                </tr>
              </thead>
              <tbody>
                {history.map((d) => (
                  <tr key={d.date}>
                    <td>{d.date}</td>
                    <td>{percentage(d.attendanceRate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </section>
  );
}
export function Privacy() {
  return (
    <section className="panel privacy" id="privacy">
      <div className="panel-heading">
        <div>
          <h2>개인정보를 먼저 생각합니다</h2>
          <p>안전한 기술, 투명한 데모</p>
        </div>
        <ShieldCheck className="privacy-shield" size={28} />
      </div>
      <div className="privacy-highlight">
        <span>
          <LockKeyhole size={20} />
        </span>
        <div>
          <strong>실제 얼굴 정보 수집 없음</strong>
          <small>합성 영상과 가상 학생 코드로 진행합니다.</small>
        </div>
      </div>
      <ul>
        <li>
          <Check size={15} />
          카메라·마이크 권한을 요청하지 않습니다.
        </li>
        <li>
          <Check size={15} />이 데모는 사전 정의된 인식 이벤트를 재생합니다.
        </li>
        <li>
          <Check size={15} />
          가상 세션은 24시간 후 만료됩니다.
        </li>
      </ul>
      <p className="privacy-note">
        실서비스 설계: 얼굴 원본 저장 최소화, 암호화된 임베딩 및 역할 기반 접근 제어. 데모에서
        구현된 보안 기능을 의미하지 않습니다.
      </p>
    </section>
  );
}
