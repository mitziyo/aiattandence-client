import { ReportPage } from '@/features/reports/report-page';
export default async function Page({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  return <ReportPage id={sessionId} mode={process.env.ATTENDANCE_ADAPTER || 'unconfigured'} />;
}
