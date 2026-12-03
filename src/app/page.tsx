import { Overview } from '@/features/overview/overview';
export const dynamic = 'force-dynamic';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ session?: string }>;
}) {
  const { session } = await searchParams;
  return <Overview sessionId={session} mode={process.env.ATTENDANCE_ADAPTER || 'unconfigured'} />;
}
