'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, CloudOff, Flag, LoaderCircle, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  alternarHecha,
  borrarTarea,
  crearTarea,
  editarTarea,
  getAjuste,
  PERSONAS,
  setAjuste,
  sincronizarTodo,
  useTareas,
  YO,
  type Lista,
  type Tarea,
} from './tareas-store';

const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Mendoza' }).format(new Date());
const fechaCorta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

function hace(ms: number | null) {
  if (!ms) return 'nunca';
  const min = Math.round((Date.now() - ms) / 60_000);
  if (min < 1) return 'recién';
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  return h < 24 ? `hace ${h} h` : `hace ${Math.round(h / 24)} d`;
}

function ordenar(a: Tarea, b: Tarea) {
  if (a.prioridad !== b.prioridad) return b.prioridad - a.prioridad;
  if ((a.vence ?? '9') !== (b.vence ?? '9')) return (a.vence ?? '9') < (b.vence ?? '9') ? -1 : 1;
  return a.creada_at < b.creada_at ? -1 : 1;
}

export function EstadoSyncLinea({ lista }: { lista: Lista }) {
  const { datos, estado } = useTareas();
  const pendientes = datos.pend.length + datos.ajPend.length;
  const d = datos.drive;
  return (
    <div className="d-sync">
      <p className="d-sync-text" aria-live="polite">
        {estado.kind === 'sincronizando' ? (
          'Sincronizando…'
        ) : estado.kind === 'error' ? (
          <>
            {estado.offline && <CloudOff aria-hidden />}
            {estado.mensaje}
          </>
        ) : (
          <>Sincronizado {hace(datos.ultimoSync)}{pendientes ? `, ${pendientes} cambio${pendientes > 1 ? 's' : ''} sin mandar` : ''}</>
        )}
      </p>
      {lista === 'ideon' && d && (
        <p className="d-sync-drive">
          {d.ok ? `Drive sincronizado ${hace(new Date(d.at).getTime())}` : `Drive: ${(d.motivo ?? 'sin sincronizar').replace(/^./, (c) => c.toLowerCase())}`}
        </p>
      )}
      <button
        type="button"
        className="d-text-btn d-sync-btn"
        onClick={() => void sincronizarTodo()}
        disabled={estado.kind === 'sincronizando'}
      >
        {estado.kind === 'sincronizando' ? <LoaderCircle className="d-spin" aria-hidden /> : <RefreshCw aria-hidden />}
        Sincronizar
      </button>
    </div>
  );
}

// Vibración corta al confirmar algo (Android; en iPhone la web no puede vibrar).
const vibrar = (ms = 12) => {
  try {
    navigator.vibrate?.(ms);
  } catch {}
};

/** Hoja que sube desde abajo, como en las apps del celular. Se cierra tocando afuera, con Esc o arrastrando hacia abajo. */
export function Hoja({ abierta, onCerrar, titulo, children }: { abierta: boolean; onCerrar: () => void; titulo: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const desde = useRef<number | null>(null);
  const [arrastre, setArrastre] = useState(0);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierta && !d.open) d.showModal();
    if (!abierta && d.open) d.close();
  }, [abierta]);

  const soltar = () => {
    if (arrastre > 90) onCerrar();
    setArrastre(0);
    desde.current = null;
  };

  return (
    <dialog
      ref={ref}
      className="d-sheet"
      aria-label={titulo}
      onClose={onCerrar}
      onClick={(e) => e.target === ref.current && onCerrar()}
      style={arrastre ? { transform: `translateY(${arrastre}px)`, transition: 'none' } : undefined}
    >
      <div
        className="d-sheet-grip"
        onPointerDown={(e) => {
          desde.current = e.clientY;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => desde.current != null && setArrastre(Math.max(0, e.clientY - desde.current))}
        onPointerUp={soltar}
        onPointerCancel={soltar}
      >
        <span aria-hidden />
      </div>
      <div className="d-sheet-body">
        <h2 className="d-sheet-title">{titulo}</h2>
        {abierta && children}
      </div>
    </dialog>
  );
}

function Interruptor({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="d-switch-row">
      <span>{children}</span>
      <input type="checkbox" role="switch" className="d-switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

/** Crear o editar una tarea, dentro de la hoja. */
function FormTarea({ lista, inicial, onListo }: { lista: Lista; inicial?: Tarea; onListo: () => void }) {
  const [titulo, setTitulo] = useState(inicial?.titulo ?? '');
  const [detalle, setDetalle] = useState(inicial?.detalle ?? '');
  const [para, setPara] = useState<string>(inicial?.para ?? YO);
  const [vence, setVence] = useState(inicial?.vence ?? '');
  const [alta, setAlta] = useState(inicial?.prioridad === 1);

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim()) return;
    const datos = { titulo: titulo.trim(), detalle: detalle.trim() || null, vence: vence || null, prioridad: (alta ? 1 : 0) as 0 | 1 };
    if (inicial) editarTarea(inicial.id, { ...datos, para: lista === 'ideon' ? para : null });
    else crearTarea({ lista, ...datos, detalle: datos.detalle ?? undefined, para });
    vibrar();
    onListo();
  };

  return (
    <form className="d-form" onSubmit={guardar}>
      <input
        className="d-input d-input-big"
        value={titulo}
        onChange={(e) => setTitulo(e.target.value)}
        placeholder={lista === 'ideon' ? 'Qué hay que hacer' : 'Qué querés anotar'}
        aria-label="Título"
        maxLength={300}
        autoFocus={!inicial}
        enterKeyHint="done"
      />
      <textarea className="d-input" rows={3} value={detalle} onChange={(e) => setDetalle(e.target.value)} placeholder="Detalle (opcional)" aria-label="Detalle" maxLength={4000} />
      {lista === 'ideon' && (
        <div className="d-field">
          <span>Para</span>
          <div className="d-seg d-seg-full" role="radiogroup" aria-label="Para">
            {PERSONAS.map((p) => (
              <button key={p} type="button" role="radio" aria-checked={para === p} onClick={() => setPara(p)}>
                {p === YO ? 'Yo' : p}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="d-form-group">
        <label className="d-switch-row">
          <span>Vence</span>
          <input type="date" className="d-input d-input-date" value={vence} onChange={(e) => setVence(e.target.value)} />
        </label>
        <Interruptor checked={alta} onChange={setAlta}>Prioridad alta</Interruptor>
      </div>
      <button type="submit" className="d-primary-btn" disabled={!titulo.trim()}>
        {inicial ? 'Guardar cambios' : 'Agregar tarea'}
      </button>
      {inicial && (
        <div className="d-form-extra">
          <button
            type="button"
            className="d-link-btn"
            onClick={() => {
              alternarHecha(inicial);
              vibrar();
              onListo();
            }}
          >
            <Check aria-hidden /> {inicial.hecha_at ? 'Volver a pendiente' : 'Marcar como hecha'}
          </button>
          <button
            type="button"
            className="d-link-btn d-danger"
            onClick={() => {
              if (!window.confirm(`¿Borrar "${inicial.titulo}"?`)) return;
              borrarTarea(inicial.id);
              onListo();
            }}
          >
            <Trash2 aria-hidden /> Borrar
          </button>
        </div>
      )}
    </form>
  );
}

function FilaTarea({ t, onAbrir }: { t: Tarea; onAbrir: () => void }) {
  const [late, setLate] = useState(false);
  const vencida = !t.hecha_at && t.vence && t.vence < hoy();
  const hecha = Boolean(t.hecha_at);
  const meta = [
    t.lista === 'ideon' ? (t.de && t.de !== YO ? `de ${t.de}` : t.para && t.para !== YO ? `para ${t.para}` : null) : null,
    hecha && t.hecha_at ? `hecha ${fechaCorta(t.hecha_at)}` : null,
  ].filter(Boolean);

  return (
    <li className={`d-task ${hecha ? 'd-is-done' : ''}`}>
      <button
        type="button"
        className={`d-task-check ${late ? 'd-pop' : ''}`}
        role="checkbox"
        aria-checked={hecha}
        aria-label={hecha ? `Marcar "${t.titulo}" como pendiente` : `Marcar "${t.titulo}" como hecha`}
        onClick={() => {
          alternarHecha(t);
          if (!hecha) vibrar();
          setLate(true);
        }}
        onAnimationEnd={() => setLate(false)}
      >
        {hecha && <Check aria-hidden />}
      </button>
      <button type="button" className="d-task-main" onClick={onAbrir}>
        <span className="d-task-title">
          {t.prioridad === 1 && !hecha && <Flag className="d-task-flag" aria-label="Prioridad alta" />}
          {t.titulo}
        </span>
        {(meta.length > 0 || t.vence) && (
          <span className="d-task-meta">
            {meta.join(', ')}
            {t.vence && <span className={`d-task-due ${vencida ? 'd-task-late' : ''}`}>{vencida ? 'Venció' : 'Vence'} {fechaCorta(t.vence)}</span>}
          </span>
        )}
      </button>
    </li>
  );
}

export function PantallaTareas({ lista, sub }: { lista: Lista; sub: string }) {
  const { datos } = useTareas();
  const mostrarHechas = getAjuste(datos, 'tareas.mostrar_hechas', false);
  const [filtro, setFiltro] = useState<'todas' | 'mias' | 'otros'>('todas');
  const [hoja, setHoja] = useState<'nueva' | string | null>(null);

  const { pendientes, hechas } = useMemo(() => {
    let ts = Object.values(datos.tareas).filter((t) => t.lista === lista && !t.borrada);
    if (lista === 'ideon' && filtro === 'mias') ts = ts.filter((t) => (t.para ?? YO) === YO);
    if (lista === 'ideon' && filtro === 'otros') ts = ts.filter((t) => (t.para ?? YO) !== YO);
    return {
      pendientes: ts.filter((t) => !t.hecha_at).sort(ordenar),
      hechas: ts.filter((t) => t.hecha_at).sort((a, b) => ((a.hecha_at ?? '') < (b.hecha_at ?? '') ? 1 : -1)),
    };
  }, [datos.tareas, lista, filtro]);

  const editando = hoja && hoja !== 'nueva' ? datos.tareas[hoja] : undefined;

  return (
    <>
      <div className="d-tile d-glass d-tasks">
        <p className="d-tile-sub">
          {pendientes.length ? `${pendientes.length} pendiente${pendientes.length === 1 ? '' : 's'}. ` : ''}
          {sub}
        </p>
        <EstadoSyncLinea lista={lista} />
        {lista === 'ideon' && (
          <div className="d-seg" role="group" aria-label="Filtrar tareas">
            {([['todas', 'Todas'], ['mias', 'Para mí'], ['otros', 'Que dejé']] as const).map(([k, l]) => (
              <button key={k} type="button" aria-pressed={filtro === k} onClick={() => setFiltro(k)}>{l}</button>
            ))}
          </div>
        )}
        {pendientes.length ? (
          <ul className="d-task-list">{pendientes.map((t) => <FilaTarea key={t.id} t={t} onAbrir={() => setHoja(t.id)} />)}</ul>
        ) : (
          <p className="d-empty">No hay nada pendiente. Tocá + para anotar algo.</p>
        )}
        {hechas.length > 0 && (
          <div className="d-done">
            <button type="button" className="d-link-btn" onClick={() => setAjuste('tareas.mostrar_hechas', !mostrarHechas)} aria-expanded={mostrarHechas}>
              {mostrarHechas ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />} Hechas ({hechas.length})
            </button>
            {mostrarHechas && <ul className="d-task-list">{hechas.map((t) => <FilaTarea key={t.id} t={t} onAbrir={() => setHoja(t.id)} />)}</ul>}
          </div>
        )}
      </div>

      <button type="button" className="d-fab" aria-label={lista === 'ideon' ? 'Nueva tarea de IDEON' : 'Anotar algo'} onClick={() => setHoja('nueva')}>
        <Plus aria-hidden />
      </button>

      <Hoja abierta={hoja !== null} onCerrar={() => setHoja(null)} titulo={editando ? 'Tarea' : lista === 'ideon' ? 'Nueva tarea de IDEON' : 'Anotar algo'}>
        <FormTarea key={hoja ?? ''} lista={lista} inicial={editando} onListo={() => setHoja(null)} />
      </Hoja>
    </>
  );
}

/** Resumen chico para la pantalla de inicio. */
export function ResumenTareas({ onIr }: { onIr: (id: string) => void }) {
  const { datos } = useTareas();
  const vivas = Object.values(datos.tareas).filter((t) => !t.borrada && !t.hecha_at);
  const fila = (lista: Lista, label: string, destino: string) => {
    const ts = vivas.filter((t) => t.lista === lista);
    const altas = ts.filter((t) => t.prioridad === 1).length;
    const vencidas = ts.filter((t) => t.vence && t.vence < hoy()).length;
    return (
      <button type="button" className="d-sum-row" onClick={() => onIr(destino)}>
        <span className="d-sum-label">{label}</span>
        <span className="d-sum-value num">{ts.length}</span>
        <span className="d-sum-detail">
          {altas ? `${altas} con prioridad` : 'pendientes'}
          {vencidas ? ` · ${vencidas} vencida${vencidas > 1 ? 's' : ''}` : ''}
        </span>
      </button>
    );
  };
  return (
    <section className="d-tile d-glass a-tasks" aria-label="Tareas">
      <header className="d-tile-head"><h2 className="d-tile-title">Tareas</h2></header>
      {fila('ideon', 'IDEON', 'ideon')}
      {fila('mias', 'Mis cosas', 'mias')}
    </section>
  );
}
