'use client';

import { useMemo, useState } from 'react';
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
          <>Sincronizado {hace(datos.ultimoSync)}{pendientes ? ` · ${pendientes} cambio${pendientes > 1 ? 's' : ''} sin mandar` : ''}</>
        )}
        {lista === 'ideon' && d && (
          <span className="d-sync-drive">
            {d.ok ? ` · Drive ${hace(new Date(d.at).getTime())}` : ` · Drive: ${d.motivo ?? 'sin sincronizar'}`}
          </span>
        )}
      </p>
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

function NuevaTarea({ lista }: { lista: Lista }) {
  const [titulo, setTitulo] = useState('');
  const [mas, setMas] = useState(false);
  const [detalle, setDetalle] = useState('');
  const [para, setPara] = useState<string>(YO);
  const [vence, setVence] = useState('');
  const [alta, setAlta] = useState(false);

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim()) return;
    crearTarea({ lista, titulo, detalle, para, vence: vence || null, prioridad: alta ? 1 : 0 });
    setTitulo('');
    setDetalle('');
    setVence('');
    setAlta(false);
    setMas(false);
  };

  return (
    <form className="d-new" onSubmit={enviar}>
      <div className="d-new-row">
        <label className="d-sr" htmlFor={`nueva-${lista}`}>Nueva tarea</label>
        <input
          id={`nueva-${lista}`}
          className="d-input"
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          placeholder={lista === 'ideon' ? 'Nueva tarea de IDEON…' : 'Anotá algo…'}
          maxLength={300}
          enterKeyHint="done"
        />
        <button type="submit" className="d-round-btn" aria-label="Agregar" disabled={!titulo.trim()}>
          <Plus aria-hidden />
        </button>
      </div>
      <button type="button" className="d-link-btn" onClick={() => setMas((v) => !v)} aria-expanded={mas}>
        {mas ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />} {mas ? 'Menos opciones' : 'Más opciones'}
      </button>
      {mas && (
        <div className="d-new-more">
          {lista === 'ideon' && (
            <label className="d-field">
              <span>Para</span>
              <select className="d-input" value={para} onChange={(e) => setPara(e.target.value)}>
                {PERSONAS.map((p) => (
                  <option key={p} value={p}>{p === YO ? `${p} (yo)` : p}</option>
                ))}
              </select>
            </label>
          )}
          <label className="d-field">
            <span>Vence</span>
            <input type="date" className="d-input" value={vence} onChange={(e) => setVence(e.target.value)} />
          </label>
          <label className="d-check">
            <input type="checkbox" checked={alta} onChange={(e) => setAlta(e.target.checked)} /> Prioridad alta
          </label>
          <label className="d-field d-field-wide">
            <span>Detalle</span>
            <textarea className="d-input" rows={3} value={detalle} onChange={(e) => setDetalle(e.target.value)} maxLength={4000} />
          </label>
        </div>
      )}
    </form>
  );
}

function FilaTarea({ t }: { t: Tarea }) {
  const [abierta, setAbierta] = useState(false);
  const [editando, setEditando] = useState(false);
  const [titulo, setTitulo] = useState(t.titulo);
  const [detalle, setDetalle] = useState(t.detalle ?? '');
  const vencida = !t.hecha_at && t.vence && t.vence < hoy();
  const hecha = Boolean(t.hecha_at);

  return (
    <li className={`d-task ${hecha ? 'd-is-done' : ''}`}>
      <div className="d-task-row">
        <button
          type="button"
          className="d-task-check"
          role="checkbox"
          aria-checked={hecha}
          aria-label={hecha ? `Marcar "${t.titulo}" como pendiente` : `Marcar "${t.titulo}" como hecha`}
          onClick={() => alternarHecha(t)}
        >
          {hecha && <Check aria-hidden />}
        </button>
        <button type="button" className="d-task-main" onClick={() => setAbierta((v) => !v)} aria-expanded={abierta}>
          <span className="d-task-title">
            {t.prioridad === 1 && !hecha && <Flag className="d-task-flag" aria-label="Prioridad alta" />}
            {t.titulo}
          </span>
          <span className="d-task-meta">
            {t.lista === 'ideon' && (t.de && t.de !== YO ? `de ${t.de}` : t.para && t.para !== YO ? `para ${t.para}` : 'mía')}
            {t.vence && <span className={vencida ? 'd-task-late' : ''}>{` · vence ${fechaCorta(t.vence)}`}</span>}
            {hecha && t.hecha_at && ` · hecha ${fechaCorta(t.hecha_at)}`}
          </span>
        </button>
      </div>
      {abierta && (
        <div className="d-task-more">
          {editando ? (
            <>
              <input className="d-input" value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={300} aria-label="Título" />
              <textarea className="d-input" rows={4} value={detalle} onChange={(e) => setDetalle(e.target.value)} maxLength={4000} aria-label="Detalle" />
              <div className="d-task-actions">
                <button
                  type="button"
                  className="d-text-btn"
                  onClick={() => {
                    if (titulo.trim()) editarTarea(t.id, { titulo: titulo.trim(), detalle: detalle.trim() || null });
                    setEditando(false);
                  }}
                >
                  Guardar
                </button>
                <button type="button" className="d-link-btn" onClick={() => setEditando(false)}>Cancelar</button>
              </div>
            </>
          ) : (
            <>
              {t.detalle ? <p className="d-task-detail">{t.detalle}</p> : <p className="d-task-detail d-muted">Sin detalle.</p>}
              <div className="d-task-actions">
                <button type="button" className="d-link-btn" onClick={() => setEditando(true)}>Editar</button>
                <button type="button" className="d-link-btn" onClick={() => editarTarea(t.id, { prioridad: t.prioridad ? 0 : 1 })}>
                  {t.prioridad ? 'Quitar prioridad' : 'Prioridad alta'}
                </button>
                <button
                  type="button"
                  className="d-link-btn d-danger"
                  onClick={() => window.confirm(`¿Borrar "${t.titulo}"?`) && borrarTarea(t.id)}
                >
                  <Trash2 aria-hidden /> Borrar
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </li>
  );
}

export function PantallaTareas({ lista, titulo, sub }: { lista: Lista; titulo: string; sub: string }) {
  const { datos } = useTareas();
  const mostrarHechas = getAjuste(datos, 'tareas.mostrar_hechas', false);
  const [filtro, setFiltro] = useState<'todas' | 'mias' | 'otros'>('todas');

  const { pendientes, hechas } = useMemo(() => {
    let ts = Object.values(datos.tareas).filter((t) => t.lista === lista && !t.borrada);
    if (lista === 'ideon' && filtro === 'mias') ts = ts.filter((t) => (t.para ?? YO) === YO);
    if (lista === 'ideon' && filtro === 'otros') ts = ts.filter((t) => (t.para ?? YO) !== YO);
    return {
      pendientes: ts.filter((t) => !t.hecha_at).sort(ordenar),
      hechas: ts.filter((t) => t.hecha_at).sort((a, b) => ((a.hecha_at ?? '') < (b.hecha_at ?? '') ? 1 : -1)),
    };
  }, [datos.tareas, lista, filtro]);

  return (
    <div className="d-tile d-glass d-tasks">
      <header className="d-tile-head">
        <div style={{ minWidth: 0 }}>
          <h2 className="d-tile-title">{titulo}</h2>
          <p className="d-tile-sub">{sub} · {pendientes.length} pendiente{pendientes.length === 1 ? '' : 's'}</p>
        </div>
      </header>
      <EstadoSyncLinea lista={lista} />
      {lista === 'ideon' && (
        <div className="d-seg" role="group" aria-label="Filtrar tareas">
          {([['todas', 'Todas'], ['mias', 'Para mí'], ['otros', 'Que dejé']] as const).map(([k, l]) => (
            <button key={k} type="button" aria-pressed={filtro === k} onClick={() => setFiltro(k)}>{l}</button>
          ))}
        </div>
      )}
      <NuevaTarea lista={lista} />
      {pendientes.length ? (
        <ul className="d-task-list">{pendientes.map((t) => <FilaTarea key={t.id} t={t} />)}</ul>
      ) : (
        <p className="d-empty">No hay nada pendiente.</p>
      )}
      {hechas.length > 0 && (
        <div className="d-done">
          <button type="button" className="d-link-btn" onClick={() => setAjuste('tareas.mostrar_hechas', !mostrarHechas)} aria-expanded={mostrarHechas}>
            {mostrarHechas ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />} Hechas ({hechas.length})
          </button>
          {mostrarHechas && <ul className="d-task-list">{hechas.map((t) => <FilaTarea key={t.id} t={t} />)}</ul>}
        </div>
      )}
    </div>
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
