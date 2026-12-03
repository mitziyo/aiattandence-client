import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { sessionSchema, snapshotSchema, reportSchema } from './schemas';
import { error } from './fixture';
const secret = process.env.MEDIA_PROXY_SECRET || randomBytes(32).toString('hex');
const mediaKey = createHash('sha256').update(secret).digest();
function mediaToken(url: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', mediaKey, iv);
  const encrypted = Buffer.concat([cipher.update(url, 'utf8'), cipher.final()]);
  // Authenticated encryption also keeps the server-only upstream address out of browser URLs.
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64url');
}
function decodeMediaToken(token: string) {
  const data = Buffer.from(token, 'base64url');
  if (data.length < 29) throw new Error('Invalid media token');
  const decipher = createDecipheriv('aes-256-gcm', mediaKey, data.subarray(0, 12));
  decipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString('utf8');
}
function resolveMedia(value: string, base: URL) {
  const url = new URL(value, base);
  const allowed = process.env.ATTENDANCE_MEDIA_ORIGIN
    ? new URL(process.env.ATTENDANCE_MEDIA_ORIGIN).origin
    : base.origin;
  if (url.origin !== base.origin && url.origin !== allowed)
    throw new Error('Media origin not allowed');
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Invalid media URL');
  return url;
}
export async function proxy(request: Request, path: string[]) {
  if (!process.env.ATTENDANCE_UPSTREAM_URL)
    return error(503, 'CONFIGURATION', '백엔드 주소가 설정되지 않았습니다.');
  const base = new URL(process.env.ATTENDANCE_UPSTREAM_URL.replace(/\/?$/, '/'));
  const media = path.length === 1 && path[0] === 'media';
  let target: URL;
  if (media) {
    const token = new URL(request.url).searchParams.get('token') || '';
    try {
      target = resolveMedia(decodeMediaToken(token), base);
    } catch {
      return error(403, 'MEDIA_TOKEN', '유효하지 않은 영상 주소입니다.');
    }
  } else target = new URL(path.map(encodeURIComponent).join('/'), base);
  const headers = new Headers();
  for (const name of [
    'cookie',
    'range',
    'if-range',
    'if-none-match',
    'content-type',
    'idempotency-key',
    'origin',
    'sec-fetch-site',
  ]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const upstream = await fetch(target, {
    method: request.method,
    headers,
    body: request.method === 'POST' ? await request.text() : undefined,
    cache: 'no-store',
    redirect: 'manual',
    signal: AbortSignal.timeout(15000),
  });
  const out = new Headers();
  for (const name of [
    'content-type',
    'content-range',
    'accept-ranges',
    'content-disposition',
    'etag',
    'last-modified',
    'content-length',
  ]) {
    const value = upstream.headers.get(name);
    if (value) out.set(name, value);
  }
  for (const cookie of upstream.headers.getSetCookie()) {
    out.append(
      'Set-Cookie',
      cookie.replace(/;\s*Domain=[^;]+/gi, '').replace(/;\s*Path=[^;]+/gi, '; Path=/'),
    );
  }
  out.set('Cache-Control', 'no-store');
  if (upstream.status >= 300 && upstream.status < 400)
    return error(502, 'UPSTREAM_REDIRECT', '백엔드 리디렉션은 지원하지 않습니다.');
  if (media || path.at(-1) === 'video' || path.at(-1) === 'report.csv') {
    const length = upstream.headers.get('content-length');
    if (length) out.set('content-length', length);
    return new Response(upstream.body, { status: upstream.status, headers: out });
  }
  out.delete('content-length');
  const data: unknown = await upstream.json().catch(() => null);
  if (data === null)
    return error(502, 'INVALID_RESPONSE', '백엔드 응답이 올바른 JSON 형식이 아닙니다.');
  if (!upstream.ok) return Response.json(data, { status: upstream.status, headers: out });
  let validated: unknown;
  if (path.length === 2 || path.length === 3) {
    const parsed = sessionSchema.safeParse(data);
    if (!parsed.success)
      return error(502, 'INVALID_RESPONSE', '백엔드 세션 응답 형식이 올바르지 않습니다.');
    const session = parsed.data;
    session.videoUrl = `/api/v1/media?token=${mediaToken(resolveMedia(session.videoUrl, base).href)}`;
    validated = session;
  } else {
    const parsed =
      path.at(-1) === 'report' ? reportSchema.safeParse(data) : snapshotSchema.safeParse(data);
    if (!parsed.success)
      return error(502, 'INVALID_RESPONSE', '백엔드 출석 응답 형식이 올바르지 않습니다.');
    validated = parsed.data;
  }
  return Response.json(validated, { status: upstream.status, headers: out });
}
