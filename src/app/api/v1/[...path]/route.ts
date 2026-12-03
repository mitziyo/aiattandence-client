import { z } from 'zod';
import { fixture, error } from '@/lib/api/fixture';
import { proxy } from '@/lib/api/proxy';
import { advanceSchema, resolveSchema } from '@/lib/api/schemas';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
async function handler(request: Request, context: { params: Promise<{ path: string[] }> }) {
  try {
    const { path } = await context.params;
    const origin = request.headers.get('origin');
    if (
      request.method === 'POST' &&
      ((origin && new URL(origin).host !== request.headers.get('host')) ||
        request.headers.get('sec-fetch-site') === 'cross-site')
    )
      return error(403, 'ORIGIN_REJECTED', 'Cross-origin write rejected');
    if (path[0] !== 'media' && (path[0] !== 'demo' || path[1] !== 'sessions'))
      return error(404, 'NOT_FOUND', '경로를 찾을 수 없습니다.');
    if (request.method === 'POST') {
      if (path.length === 2) z.uuid().parse(request.headers.get('Idempotency-Key'));
      if (path.at(-1) === 'advance') advanceSchema.parse(await request.clone().json());
      if (path.at(-1) === 'resolve') resolveSchema.parse(await request.clone().json());
    }
    const adapter = process.env.ATTENDANCE_ADAPTER;
    const response =
      adapter === 'fixture'
        ? await fixture(request, path)
        : adapter === 'http'
          ? await proxy(request, path)
          : error(503, 'CONFIGURATION', 'ATTENDANCE_ADAPTER를 fixture 또는 http로 설정해 주세요.');
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch (e) {
    if (e instanceof z.ZodError || e instanceof SyntaxError)
      return error(400, 'INVALID_DATA', '요청 또는 서버 데이터 형식이 올바르지 않습니다.');
    return error(
      502,
      'UPSTREAM_UNAVAILABLE',
      '서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.',
    );
  }
}
export { handler as GET, handler as POST, handler as HEAD };
