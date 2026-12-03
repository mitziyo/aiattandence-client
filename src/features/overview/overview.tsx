'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import {
  ArrowRight,
  Video,
  ScanFace,
  ClipboardCheck,
  Play,
  Layers,
  ShieldCheck,
  ChartNoAxesCombined,
  Check,
} from 'lucide-react';
import { Shell } from '@/components/shell';
import { Privacy, WeeklyChart } from '@/components/panels';
import { api } from '@/lib/api/client';
export function Overview({ mode, sessionId }: { mode: string; sessionId?: string }) {
  const router = useRouter();
  const key = useRef<string | null>(null);
  const [navigating, setNavigating] = useState(false);
  const launch = useMutation({
    mutationFn: () => {
      key.current ??= sessionStorage.getItem('attendance-launch-key') || crypto.randomUUID();
      sessionStorage.setItem('attendance-launch-key', key.current);
      return api.launch(key.current);
    },
    onSuccess: (session) => {
      sessionStorage.removeItem('attendance-launch-key');
      setNavigating(true);
      router.push(`/attendance/live/${session.sessionId}`);
    },
  });
  return (
    <Shell
      sessionId={sessionId}
      title="프로젝트 개요"
      description="출석의 번거로움을 줄이고, 배움의 순간에 집중하세요."
      mode={mode}
    >
      <section className="hero" id="demo">
        <div className="hero-copy">
          <span className="hero-badge">
            <span className="green-dot" /> COMPUTER VISION PROJECT
          </span>
          <h2>
            출석은 더 스마트하게.
            <br />
            <span>수업은 더 여유롭게.</span>
          </h2>
          <p>
            카메라 영상에서 학생을 인식하고 출석 기록으로 연결하는
            <br className="desktop-break" /> AI 출석 관리의 흐름을 직접 경험해 보세요.
          </p>
          <button
            className="button primary hero-button"
            onClick={() => launch.mutate()}
            disabled={launch.isPending || navigating}
          >
            <Play size={17} fill="currentColor" />
            {launch.isPending || navigating ? '데모 준비 중…' : '데모 시작'}
            <ArrowRight size={18} />
          </button>
          <div className="hero-meta">
            <span>
              <Check size={14} />
              설치 없이 바로 체험
            </span>
            <span>
              <Check size={14} />
              가상 데이터 사용
            </span>
          </div>
          {launch.error && (
            <div role="alert" className="error-inline">
              {launch.error.message} 동일한 시작 요청으로 다시 시도할 수 있습니다.
            </div>
          )}
        </div>
        <div className="hero-visual">
          <div className="visual-window">
            <div className="visual-top">
              <span>
                <i />
                <i />
                <i />
              </span>
              <small>AI ATTENDANCE / LIVE DEMO</small>
              <ScanFace size={15} />
            </div>
            <div className="visual-scene">
              <video
                src="/demo-classroom.webm"
                poster="/classroom-poster.svg"
                muted
                playsInline
                preload="none"
                aria-label="합성 교실 영상 미리보기"
              />
              <div className="visual-label">
                <span className="green-dot" /> CAMERA 01 · SIMULATION
              </div>
              <div className="preview-box box-one">
                <span>
                  STU-001 <Check size={10} />
                </span>
              </div>
              <div className="preview-box box-two">
                <span>
                  STU-002 <Check size={10} />
                </span>
              </div>
            </div>
            <div className="visual-bottom">
              <span>
                <ShieldCheck size={15} />
                가상 교실 · 개인정보 수집 없음
              </span>
              <span className="status present">
                <i />
                데모 준비 완료
              </span>
            </div>
          </div>
          <div className="floating-card">
            <span>
              <ClipboardCheck size={23} />
            </span>
            <div>
              <strong>인식에서 기록까지</strong>
              <small>하나의 자연스러운 흐름</small>
            </div>
          </div>
        </div>
      </section>
      <section className="workflow" id="workflow">
        <div className="section-title">
          <div>
            <span className="eyebrow">HOW IT WORKS</span>
            <h2>한눈에 보는 출석 처리 과정</h2>
          </div>
          <p>복잡한 기술을, 간결한 경험으로.</p>
        </div>
        <div className="workflow-grid">
          {[
            {
              icon: Video,
              title: '영상 입력',
              text: '교실 카메라의 영상 프레임을 입력받습니다.',
              detail: 'CAMERA STREAM',
            },
            {
              icon: ScanFace,
              title: '얼굴 인식',
              text: '얼굴 감지와 임베딩으로 등록 정보를 비교합니다.',
              detail: 'DETECTION & MATCHING',
            },
            {
              icon: ClipboardCheck,
              title: '출석 기록',
              text: '출석 상태를 판단하고 대시보드에 반영합니다.',
              detail: 'ATTENDANCE & ANALYTICS',
            },
          ].map(({ icon: Icon, title, text, detail }, i) => (
            <article className="workflow-card" key={title}>
              <div>
                <span className="workflow-icon">
                  <Icon size={24} />
                </span>
                <span className="step-number">0{i + 1}</span>
              </div>
              <h3>{title}</h3>
              <p>{text}</p>
              <small>{detail}</small>
              {i < 2 && <ArrowRight className="flow-arrow" size={18} />}
            </article>
          ))}
        </div>
      </section>
      <div className="architecture-strip">
        <span>
          <Layers size={18} />
          SYSTEM ARCHITECTURE
        </span>
        <p>
          Camera <ArrowRight size={14} /> OpenCV / Recognition <ArrowRight size={14} /> Attendance
          API <ArrowRight size={14} /> Database <ArrowRight size={14} /> Dashboard
        </p>
      </div>
      <div className="lower-grid">
        <WeeklyChart />
        <Privacy />
      </div>
      <div className="overview-note">
        <ChartNoAxesCombined size={16} />
        출석·지각·검토·확정·보고서까지, 약 60초 안에 전체 흐름을 체험할 수 있습니다.
      </div>
    </Shell>
  );
}
