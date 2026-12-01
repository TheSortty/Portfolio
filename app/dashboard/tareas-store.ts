'use client';

import { useSyncExternalStore } from 'react';

// Tareas y ajustes del panel, primero en el dispositivo y después en la nube.
// - Todo cambio se guarda al instante en localStorage y queda "pendiente".
// - Cuando hay conexión, se manda a /api/dashboard/tareas (Worker littlemc-tareas, D1).
// - Gana el cambio más nuevo (actualizada_at). Sin internet la app sigue funcionando.

export type Lista = 'ideon' | 'mias';
export const PERSONAS = ['Gonza', 'Angelo', 'Celeste'] as const;
export const YO = 'Gonza';

export type Tarea = {
  id: string;
  lista: Lista;
  titulo: string;
  detalle: string | null;
  para: string | null;
  de: string | null;
  vence: string | null; // YYYY-MM-DD
  prioridad: 0 | 1;
  hecha_at: string | null;
  borrada: 0 | 1;
  creada_at: string;
  actualizada_at: string;
  drive_pendiente?: number;
};

type Ajuste = { valor: unknown; actualizada_at: string };
export type EstadoDrive = { ok: boolean; at: string; motivo?: string; traidas?: number; llevadas?: number } | null;

type Datos = {
  tareas: Record<string, Tarea>;
  pend: string[];
  ajustes: Record<string, Ajuste>;
  ajPend: string[];
  desde: string | null;
  ultimoSync: number | null;
  drive: EstadoDrive;
};

export type EstadoSync =
  | { kind: 'idle' }
  | { kind: 'sincronizando' }
  | { kind: 'error'; mensaje: string; offline: boolean };

const KEY = 'littlemc:tareas:v1';
const vacio = (): Datos => ({ tareas: {}, pend: [], ajustes: {}, ajPend: [], desde: null, ultimoSync: null, drive: null });

let datos: Datos = vacio();
let estado: EstadoSync = { kind: 'idle' };
let cargado = false;
let snapshot: { datos: Datos; estado: EstadoSync } = { datos, estado };
const oyentes = new Set<() => void>();

function emitir() {
  snapshot = { datos, estado };
  oyentes.forEach((f) => f());
}

function cargar() {
  if (cargado || typeof window === 'undefined') return;
  cargado = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) datos = { ...vacio(), ...(JSON.parse(raw) as Datos) };
  } catch {}
  snapshot = { datos, estado };
}

function guardar() {
  try {
    localStorage.setItem(KEY, JSON.stringify(datos));
  } catch {}
}

const ahoraISO = () => new Date().toISOString();

function marcarPend(lista: 'pend' | 'ajPend', id: string) {
  if (!datos[lista].includes(id)) datos = { ...datos, [lista]: [...datos[lista], id] };
}

// ---------- tareas ----------

export function crearTarea(p: { lista: Lista; titulo: string; detalle?: string; para?: string; vence?: string | null; prioridad?: 0 | 1 }) {
  const titulo = p.titulo.trim().slice(0, 300);
  if (!titulo) return;
  const ts = ahoraISO();
  const t: Tarea = {
    id: crypto.randomUUID(),
    lista: p.lista,
    titulo,
    detalle: p.detalle?.trim().slice(0, 4000) || null,
    para: p.lista === 'ideon' ? p.para || YO : null,
    de: p.lista === 'ideon' ? YO : null,
    vence: p.vence || null,
    prioridad: p.prioridad ?? 0,
    hecha_at: null,
    borrada: 0,
    creada_at: ts,
    actualizada_at: ts,
  };
  datos = { ...datos, tareas: { ...datos.tareas, [t.id]: t } };
  marcarPend('pend', t.id);
  guardar();
  emitir();
  programarSync();
}

export function editarTarea(id: string, cambios: Partial<Pick<Tarea, 'titulo' | 'detalle' | 'para' | 'vence' | 'prioridad' | 'hecha_at' | 'borrada'>>) {
  const t = datos.tareas[id];
  if (!t) return;
  const nueva = { ...t, ...cambios, actualizada_at: ahoraISO() };
  datos = { ...datos, tareas: { ...datos.tareas, [id]: nueva } };
  marcarPend('pend', id);
  guardar();
  emitir();
  programarSync();
}

export const alternarHecha = (t: Tarea) => editarTarea(t.id, { hecha_at: t.hecha_at ? null : ahoraISO() });
export const borrarTarea = (id: string) => editarTarea(id, { borrada: 1 });

// ---------- ajustes ----------

export function setAjuste(clave: string, valor: unknown) {
  datos = { ...datos, ajustes: { ...datos.ajustes, [clave]: { valor, actualizada_at: ahoraISO() } } };
  marcarPend('ajPend', clave);
  guardar();
  emitir();
  programarSync();
}

export function getAjuste<T>(d: Datos, clave: string, defecto: T): T {
  const a = d.ajustes[clave];
  return a ? (a.valor as T) : defecto;
}

// ---------- sincronización ----------

let timer: ReturnType<typeof setTimeout> | undefined;
function programarSync(ms = 1500) {
  clearTimeout(timer);
  timer = setTimeout(() => void sincronizar(), ms);
}

async function pedir(body: unknown, drive = false) {
  const r = await fetch(`/api/dashboard/tareas${drive ? '?drive=1' : ''}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
    redirect: 'manual',
  });
  if (r.type === 'opaqueredirect') throw Object.assign(new Error('Tu sesión venció. Recargá la página.'), { offline: false });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error ?? `Error ${r.status}`), { offline: Boolean(j.offline) });
  return j;
}

let enCurso: Promise<void> | null = null;

export function sincronizar(): Promise<void> {
  cargar();
  if (enCurso) return enCurso;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    estado = { kind: 'error', mensaje: 'Sin conexión: los cambios quedan guardados acá.', offline: true };
    emitir();
    return Promise.resolve();
  }
  enCurso = (async () => {
    estado = { kind: 'sincronizando' };
    emitir();
    const enviadas = datos.pend.map((id) => datos.tareas[id]).filter(Boolean);
    const enviadosAj = datos.ajPend.map((k) => ({ clave: k, ...datos.ajustes[k] })).filter((a) => a.actualizada_at);
    try {
      const r = (await pedir({ desde: datos.desde, tareas: enviadas, ajustes: enviadosAj })) as {
        ahora: string;
        tareas: Tarea[];
        ajustes: { clave: string; valor: unknown; actualizada_at: string }[];
        drive: EstadoDrive;
      };
      // Lo que se mandó y no se volvió a tocar mientras tanto deja de estar pendiente.
      const pend = datos.pend.filter((id) => {
        const env = enviadas.find((t) => t.id === id);
        return !env || datos.tareas[id]?.actualizada_at !== env.actualizada_at;
      });
      const ajPend = datos.ajPend.filter((k) => {
        const env = enviadosAj.find((a) => a.clave === k);
        return !env || datos.ajustes[k]?.actualizada_at !== env.actualizada_at;
      });
      const tareas = { ...datos.tareas };
      for (const t of r.tareas) {
        const local = tareas[t.id];
        if (!local || t.actualizada_at >= local.actualizada_at) tareas[t.id] = t;
      }
      const ajustes = { ...datos.ajustes };
      for (const a of r.ajustes) {
        const local = ajustes[a.clave];
        if (!local || a.actualizada_at >= local.actualizada_at) ajustes[a.clave] = { valor: a.valor, actualizada_at: a.actualizada_at };
      }
      datos = { tareas, pend, ajustes, ajPend, desde: r.ahora, ultimoSync: Date.now(), drive: r.drive ?? datos.drive };
      guardar();
      estado = { kind: 'idle' };
    } catch (e) {
      const err = e as Error & { offline?: boolean };
      estado = { kind: 'error', mensaje: err.message || 'No se pudo sincronizar.', offline: Boolean(err.offline) };
    } finally {
      enCurso = null;
      emitir();
    }
  })();
  return enCurso;
}

/** Botón "Sincronizar": manda lo local, sincroniza el Drive y trae lo nuevo. */
export async function sincronizarTodo() {
  await sincronizar();
  if (estado.kind === 'error') return;
  try {
    estado = { kind: 'sincronizando' };
    emitir();
    const drive = (await pedir({}, true)) as EstadoDrive;
    datos = { ...datos, drive };
    guardar();
    estado = { kind: 'idle' };
  } catch (e) {
    estado = { kind: 'error', mensaje: (e as Error).message, offline: false };
  }
  emitir();
  await sincronizar();
}

// ---------- React ----------

function suscribir(f: () => void) {
  cargar();
  oyentes.add(f);
  return () => oyentes.delete(f);
}

const servidor = { datos: vacio(), estado: { kind: 'idle' } as EstadoSync };

export function useTareas() {
  return useSyncExternalStore(
    suscribir,
    () => {
      cargar();
      return snapshot;
    },
    () => servidor,
  );
}

/** Sincroniza al abrir, cada minuto con la app a la vista, al volver internet y al volver a la app. */
export function iniciarSyncAutomatico(): () => void {
  cargar();
  emitir();
  void sincronizar();
  const id = setInterval(() => !document.hidden && void sincronizar(), 60_000);
  const alVolver = () => !document.hidden && void sincronizar();
  const online = () => void sincronizar();
  document.addEventListener('visibilitychange', alVolver);
  window.addEventListener('online', online);
  return () => {
    clearInterval(id);
    document.removeEventListener('visibilitychange', alVolver);
    window.removeEventListener('online', online);
  };
}
