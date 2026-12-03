import Link from 'next/link';
export default function NotFound() {
  return (
    <main className="state-panel">
      <h1>페이지를 찾을 수 없습니다</h1>
      <p>주소를 확인하거나 새 데모를 시작해 주세요.</p>
      <Link className="button primary" href="/">
        프로젝트 홈으로
      </Link>
    </main>
  );
}
