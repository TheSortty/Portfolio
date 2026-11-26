import type { NextRequest } from 'next/server';
import { gatewayFetch, json, requireUser, sameOrigin } from '@/lib/dashboard/server';

// Mantenimiento de los equipos (littlemc y la Rock 5B).
//   POST { host, action, confirm? }
// El gateway se lo pasa al puente, que lo corre por SSH. La lista blanca de
// acciones vive en el puente: acá solo se filtra lo que apaga o reinicia.

export const dynamic = 'force-dynamic';

// Estas cortan el servicio: el navegador tiene que mandar confirm: true.
const CORTAN = new Set(['reiniciar', 'apagar']);

export async function POST(request: NextRequest) {
  const denied = await requireUser(request);
  if (denied) return denied;
  if (!sameOrigin(request)) return json({ error: 'Origen no permitido.' }, 403);

  const body = (await request.json().catch(() => null)) as
    | { host?: unknown; action?: unknown; confirm?: unknown }
    | null;

  const host = String(body?.host ?? '').trim().toLowerCase();
  const action = String(body?.action ?? '').trim().toLowerCase();
  if (!host || !action) return json({ error: 'Falta el equipo o la acción.' }, 400);

  const confirm = body?.confirm === true;
  if (CORTAN.has(action) && !confirm) {
    return json({ error: 'Esa acción corta el servicio: hay que confirmarla.' }, 400);
  }

  // Algunos comandos (apt, journalctl) tardan más que el límite normal.
  const r = await gatewayFetch('/v1/maint', {
    method: 'POST',
    body: { host, action, ...(confirm ? { confirm: true } : {}) },
    timeoutMs: 120_000,
  });
  return r.ok ? json(r.body, r.status) : r.response;
}
