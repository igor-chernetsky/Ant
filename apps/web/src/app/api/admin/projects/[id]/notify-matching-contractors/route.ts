import { proxyBackendJson } from '@/lib/backend-proxy';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  return proxyBackendJson(
    `/v1/admin/projects/${encodeURIComponent(id)}/notify-matching-contractors`,
    { method: 'POST' },
  );
}
