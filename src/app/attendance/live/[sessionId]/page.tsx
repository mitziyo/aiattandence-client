import { Dashboard } from '@/features/attendance/dashboard';
export default async function Page({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  return <Dashboard id={sessionId} mode={process.env.ATTENDANCE_ADAPTER || 'unconfigured'} />;
}
