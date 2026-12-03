'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Video,
  Users,
  ChartNoAxesCombined,
  ScanFace,
  ArrowUpRight,
  ShieldCheck,
  Layers,
  ChevronDown,
} from 'lucide-react';
export function Brand() {
  return (
    <span className="brand">
      <span className="brand-icon">
        <ScanFace size={25} />
      </span>
      <span>
        AI Attendance<small>에이아이 어텐던스</small>
      </span>
    </span>
  );
}
export function Shell({
  children,
  sessionId,
  title,
  description,
  mode,
}: {
  children: React.ReactNode;
  sessionId?: string;
  title: string;
  description: string;
  mode?: string;
}) {
  const pathname = usePathname();
  const live = sessionId ? `/attendance/live/${sessionId}` : '/#demo';
  const home = sessionId ? '/?session=' + encodeURIComponent(sessionId) : '/';
  const links = [
    { href: home, label: '프로젝트 개요', icon: LayoutDashboard, active: pathname === '/' },
    { href: live, label: '실시간 출석', icon: Video, active: pathname.startsWith('/attendance') },
    {
      href: sessionId ? `${live}#roster` : '/#workflow',
      label: '학생 명단',
      icon: Users,
      active: false,
    },
    {
      href: sessionId ? `/reports/${sessionId}` : '/#reports-preview',
      label: '출석 보고서',
      icon: ChartNoAxesCombined,
      active: pathname.startsWith('/reports'),
    },
  ];
  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">
        본문으로 건너뛰기
      </a>
      <aside className="sidebar">
        <Link href={home} aria-label="AI Attendance 홈">
          <Brand />
        </Link>
        <div className="nav-caption">WORKSPACE</div>
        <nav aria-label="주요 메뉴">
          {links.map(({ href, label, icon: Icon, active }) => (
            <Link
              key={label}
              href={href}
              className={`nav-link ${active ? 'active' : ''}`}
              aria-current={active ? 'page' : undefined}
            >
              <Icon size={19} />
              <span>{label}</span>
              {active && <span className="nav-dot" />}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="demo-note">
            <span className="green-dot" /> PORTFOLIO DEMO
            <p>
              기술로 줄이는 출석의 번거로움.
              <br />더 중요한 순간에 집중하세요.
            </p>
          </div>
          <Link href={sessionId ? `${live}#privacy` : '/#privacy'} className="nav-link">
            <ShieldCheck size={18} />
            개인정보 안내
            <ArrowUpRight size={15} />
          </Link>
          <div className="sidebar-version">
            AI ATTENDANCE <span>v1.0</span>
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumb">
            워크스페이스 <span>/</span> <strong>{title}</strong>
          </div>
          <div className="topbar-right">
            <span className="mode-pill">
              {mode === 'http'
                ? 'API 연결 모드'
                : mode === 'fixture'
                  ? '가상 데이터 데모'
                  : '설정 필요'}
            </span>
            <span className="header-divider" />
            <span className="admin-avatar">AD</span>
            <span className="admin-label">
              관리자<small>Demo account</small>
            </span>
          </div>
        </header>
        <main id="main" className="main">
          <div className="page-heading">
            <div>
              <div className="eyebrow">AI-POWERED ATTENDANCE</div>
              <h1>{title}</h1>
              <p>{description}</p>
            </div>
            {sessionId && (
              <div className="class-chip">
                <Layers size={18} />
                <span>컴퓨터 비전 · A반</span>
                <ChevronDown size={15} />
              </div>
            )}
          </div>
          {children}
        </main>
        <footer className="footer">
          <span>
            <span className="green-dot" />
            {mode === 'http' ? '백엔드 API 연결 모드' : '시뮬레이션 환경 · 실제 학생 정보 미사용'}
          </span>
          <span>Designed for a smarter classroom</span>
        </footer>
      </div>
    </div>
  );
}
