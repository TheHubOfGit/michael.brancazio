import { Env } from '../types/worker';
import { getCorsHeaders } from '../middleware/cors';
import { errorResponse } from '../middleware/errorHandler';
import { getPublicResume, parseResumeSite } from '../services/resume';

export function handleResume(request: Request, env?: Env): Response {
  const url = new URL(request.url);
  const site = parseResumeSite(url.searchParams.get('site'));
  if (!site) {
    return errorResponse('Invalid site parameter. Expected "portfolio" or "os".', 400, request, undefined, env);
  }

  const payload = getPublicResume(site);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'public, max-age=300, stale-while-revalidate=86400',
    'X-Content-Type-Options': 'nosniff',
    ...getCorsHeaders(request, env),
  };

  if (request.method === 'HEAD') {
    return new Response(null, { status: 200, headers });
  }
  return new Response(JSON.stringify(payload), { status: 200, headers });
}
