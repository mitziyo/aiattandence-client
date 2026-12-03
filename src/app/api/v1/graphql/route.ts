export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  const parsedOrigin = origin ? URL.parse(origin) : null;
  if ((origin && (!parsedOrigin || parsedOrigin.host !== request.headers.get('host'))) || request.headers.get('sec-fetch-site') === 'cross-site') {
    return Response.json({ error: { code: 'ORIGIN_REJECTED', message: 'Cross-origin write rejected' } }, { status: 403 });
  }
  if (process.env.ATTENDANCE_ADAPTER !== 'http' || !process.env.ATTENDANCE_UPSTREAM_URL) {
    return Response.json({ error: { code: 'CONFIGURATION', message: 'Apollo requires ATTENDANCE_ADAPTER=http and ATTENDANCE_UPSTREAM_URL' } }, { status: 503 });
  }
  try {
    if (!request.headers.get('content-type')?.includes('application/json')) return Response.json({ error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Use application/json' } }, { status: 415 });
    const body = await request.text();
    if (new TextEncoder().encode(body).length > 65536) return Response.json({ error: { code: 'INVALID_INPUT', message: 'Request too large' } }, { status: 413 });
    const base = new URL(process.env.ATTENDANCE_UPSTREAM_URL.replace(/\/?$/, '/'));
    const headers = new Headers({ 'Content-Type': 'application/json' });
    for (const name of ['cookie', 'origin', 'sec-fetch-site']) { const value = request.headers.get(name); if (value) headers.set(name, value); }
    const upstream = await fetch(new URL('graphql', base), { method: 'POST', headers, body, cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(15000) });
    const outgoing = new Headers({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    for (const cookie of upstream.headers.getSetCookie()) outgoing.append('Set-Cookie', cookie.replace(/;\s*Domain=[^;]+/ig, ''));
    if (upstream.status >= 300 && upstream.status < 400) return Response.json({ error: { code: 'UPSTREAM_REDIRECT', message: 'Unexpected upstream redirect' } }, { status: 502 });
    return new Response(upstream.body, { status: upstream.status, headers: outgoing });
  } catch { return Response.json({ error: { code: 'UPSTREAM_UNAVAILABLE', message: 'Backend unavailable' } }, { status: 502 }); }
}
