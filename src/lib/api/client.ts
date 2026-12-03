import { apolloApi, ApolloApiError } from './apollo';
import { z } from 'zod';
import { sessionSchema, snapshotSchema, reportSchema, type Resolution } from './schemas';
export { ApolloApiError as ApiError };
const ApiError = ApolloApiError;
async function request<T>(path: string, schema: z.ZodType<T>, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/v1/demo/sessions${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init?.headers },
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(0, 'NETWORK', '네트워크 연결을 확인하고 다시 시도해 주세요.');
  }
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = z
      .object({ error: z.object({ code: z.string(), message: z.string() }) })
      .safeParse(data);
    throw new ApiError(
      response.status,
      error.success ? error.data.error.code : 'SERVER',
      error.success ? error.data.error.message : '서버 응답을 불러오지 못했습니다.',
    );
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success)
    throw new ApiError(502, 'INVALID_RESPONSE', '서버 응답 형식이 올바르지 않습니다.');
  return parsed.data;
}
const restApi = {
  launch: (key: string) =>
    request('', sessionSchema, { method: 'POST', headers: { 'Idempotency-Key': key } }),
  session: (id: string) => request(`/${encodeURIComponent(id)}`, sessionSchema),
  advance: (id: string, throughMs: number) =>
    request(`/${encodeURIComponent(id)}/advance`, snapshotSchema, {
      method: 'POST',
      body: JSON.stringify({ throughMs }),
    }),
  resolve: (id: string, reviewId: string, body: Resolution) =>
    request(
      `/${encodeURIComponent(id)}/reviews/${encodeURIComponent(reviewId)}/resolve`,
      snapshotSchema,
      { method: 'POST', body: JSON.stringify(body) },
    ),
  finalize: (id: string) =>
    request(`/${encodeURIComponent(id)}/finalize`, snapshotSchema, { method: 'POST' }),
  report: (id: string) => request(`/${encodeURIComponent(id)}/report`, reportSchema),
};

// Explicit transport selection; never silently falls back when the backend fails.
export const api = process.env.NEXT_PUBLIC_ATTENDANCE_TRANSPORT === 'apollo' ? apolloApi : restApi;
