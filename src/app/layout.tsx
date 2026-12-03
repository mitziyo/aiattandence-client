import type { Metadata } from 'next';
import '@fontsource/noto-sans-kr/400.css';
import '@fontsource/noto-sans-kr/500.css';
import '@fontsource/noto-sans-kr/700.css';
import './globals.css';
import { Providers } from '@/components/providers';
export const metadata: Metadata = {
  title: 'AI Attendance | 에이아이 어텐던스',
  description: '컴퓨터 비전으로 연결하는 더 스마트한 출석. 한국어 인터랙티브 포트폴리오 데모.',
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
