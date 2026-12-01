import type { NextRequest } from 'next/server';
import { json, requireUser, sameOrigin } from '@/lib/dashboard/server';

// Tareas y ajustes del panel. Viven en el Worker `littlemc-tareas` (D1 en Cloudflare),
// así funcionan aunque littlemc esté apagada. Este endpoint verifica la sesión de Access
// y le pasa el pedido con el secreto compartido.
//   POST                → { desde?, tareas?, ajustes? }  sincroniza con D1
//   POST ?drive=1       → sincroniza ya con el Drive de IDEON
// Secrets del Worker: DASHBOARD_TAREAS_URL, DASHBOARD_TAREAS_TOKEN.

export const dynamic = 'force-dynamic';

const MAX_BYTES = 512 * 1024;

export async function POST(request: NextRequest) {
  const denied = await requireUser(request);
  if (denied) return denied;
  if (!sameOrigin(request)) return json({ error: 'Origen no permitido.' }, 403);

  const base = process.env.DASHBOARD_TAREAS_URL;
  const token = process.env.DASHBOARD_TAREAS_TOKEN;
  if (!base || !token) return json({ error: 'Las tareas todavía no están configuradas.' }, 503);

  const drive = request.nextUrl.searchParams.get('drive') === '1';
  const body = drive ? '{}' : await request.text();
  if (body.length > MAX_BYTES) return json({ error: 'Demasiados cambios juntos.' }, 413);

  try {
    const r = await fetch(`${base.replace(/\/+$/, '')}${drive ? '/v1/drive/sync' : '/v1/sync'}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body,
      signal: AbortSignal.timeout(drive ? 60_000 : 15_000),
      cache: 'no-store',
    });
    const data = await r.json().catch(() => ({ error: 'Respuesta inválida.' }));
    return json(data, r.status);
  } catch {
    return json({ error: 'No se pudo hablar con el servicio de tareas.', offline: true }, 502);
  }
}
