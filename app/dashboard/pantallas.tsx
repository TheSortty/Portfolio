'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ExternalLink, Eye, EyeOff, RefreshCw } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { getAjuste, setAjuste, useTareas } from './tareas-store';

// Pantallas completas que se pasan con swipe vertical (scroll-snap), con puntos al costado.
// El orden, las ocultas, dónde abre y si "engancha" de a una pantalla se guardan como ajustes
// (sincronizados entre dispositivos). La última pantalla vista queda solo en este dispositivo.

export type Pantalla = { id: string; label: string; icon: LucideIcon; fija?: boolean; contenido: React.ReactNode };

const ULTIMA = 'littlemc:pantalla';

export function ordenarPantallas(todas: Pantalla[], orden: string[], ocultas: string[]) {
  const pos = (id: string) => {
    const i = orden.indexOf(id);
    return i === -1 ? 1000 + todas.findIndex((p) => p.id === id) : i;
  };
  return [...todas].sort((a, b) => pos(a.id) - pos(b.id)).filter((p) => p.fija || !ocultas.includes(p.id));
}

export function Paginador({ pantallas, onRefrescar, refrescando }: { pantallas: Pantalla[]; onRefrescar: () => void; refrescando: boolean }) {
  const { datos } = useTareas();
  const engancha = getAjuste(datos, 'pantallas.engancha', true);
  const abrirEn = getAjuste<string>(datos, 'pantallas.abrir_en', 'ultima');
  const [actual, setActual] = useState(pantallas[0]?.id);
  const listo = useRef(false);

  // Al abrir: ir a la pantalla elegida (o la última vista), sin animación.
  useEffect(() => {
    if (listo.current || !pantallas.length) return;
    listo.current = true;
    let destino = abrirEn;
    if (abrirEn === 'ultima') {
      try {
        destino = localStorage.getItem(ULTIMA) ?? pantallas[0].id;
      } catch {
        destino = pantallas[0].id;
      }
    }
    const el = document.getElementById(`p-${destino}`);
    if (el && destino !== pantallas[0].id) requestAnimationFrame(() => el.scrollIntoView({ behavior: 'instant' as ScrollBehavior }));
  }, [pantallas, abrirEn]);

  // Qué pantalla se está viendo.
  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            const id = e.target.id.slice(2);
            setActual(id);
            try {
              localStorage.setItem(ULTIMA, id);
            } catch {}
          }
        }
      },
      { threshold: 0.55 },
    );
    pantallas.forEach((p) => {
      const el = document.getElementById(`p-${p.id}`);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [pantallas]);

  return (
    <>
      <div className="d-pages" data-snap={engancha ? '1' : '0'}>
        {pantallas.map((p) => (
          <section key={p.id} id={`p-${p.id}`} className={`d-page d-page-${p.id.startsWith('equipo-') ? 'equipo' : p.id}`} aria-label={p.label}>
            <p className="d-page-label"><p.icon aria-hidden /> {p.label}</p>
            <div className="d-page-body">{p.contenido}</div>
          </section>
        ))}
      </div>
      <nav className="d-rail d-glass" aria-label="Pantallas">
        <button type="button" onClick={onRefrescar} disabled={refrescando} aria-label="Actualizar el estado" className="d-rail-refresh">
          <RefreshCw className={refrescando ? 'd-spin' : ''} aria-hidden />
        </button>
        {pantallas.map((p) => (
          <a
            key={p.id}
            href={`#p-${p.id}`}
            aria-label={p.label}
            title={p.label}
            aria-current={p.id === actual ? 'true' : undefined}
            onClick={(e) => {
              e.preventDefault();
              document.getElementById(`p-${p.id}`)?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            <span aria-hidden />
          </a>
        ))}
      </nav>
    </>
  );
}

export function irA(id: string) {
  document.getElementById(`p-${id}`)?.scrollIntoView({ behavior: 'smooth' });
}

export function PantallaAjustes({ todas }: { todas: Pantalla[] }) {
  const { datos } = useTareas();
  const orden = getAjuste<string[]>(datos, 'pantallas.orden', []);
  const ocultas = getAjuste<string[]>(datos, 'pantallas.ocultas', []);
  const engancha = getAjuste(datos, 'pantallas.engancha', true);
  const abrirEn = getAjuste<string>(datos, 'pantallas.abrir_en', 'ultima');
  const mostrarHechas = getAjuste(datos, 'tareas.mostrar_hechas', false);
  const lista = ordenarPantallas(todas, orden, []);

  const mover = (id: string, delta: number) => {
    const ids = lista.map((p) => p.id);
    const i = ids.indexOf(id);
    const j = i + delta;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    setAjuste('pantallas.orden', ids);
  };
  const alternarVisible = (id: string) =>
    setAjuste('pantallas.ocultas', ocultas.includes(id) ? ocultas.filter((x) => x !== id) : [...ocultas, id]);

  return (
    <div className="d-tile d-glass d-settings">
      <header className="d-tile-head">
        <div>
          <h2 className="d-tile-title">Ajustes</h2>
          <p className="d-tile-sub">Se guardan en este dispositivo y se sincronizan con los demás.</p>
        </div>
      </header>

      <div className="d-set-group">
        <h3 className="d-set-title">Pantallas</h3>
        <ul className="d-set-list">
          {lista.map((p, i) => {
            const oculta = !p.fija && ocultas.includes(p.id);
            return (
              <li key={p.id} className={oculta ? 'd-is-off' : ''}>
                <p.icon aria-hidden />
                <span className="d-set-name">{p.label}</span>
                <button type="button" aria-label={`Subir ${p.label}`} onClick={() => mover(p.id, -1)} disabled={i === 0}><ArrowUp aria-hidden /></button>
                <button type="button" aria-label={`Bajar ${p.label}`} onClick={() => mover(p.id, 1)} disabled={i === lista.length - 1}><ArrowDown aria-hidden /></button>
                <button
                  type="button"
                  aria-label={oculta ? `Mostrar ${p.label}` : `Ocultar ${p.label}`}
                  aria-pressed={!oculta}
                  onClick={() => alternarVisible(p.id)}
                  disabled={p.fija}
                >
                  {oculta ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="d-set-group">
        <h3 className="d-set-title">Comportamiento</h3>
        <label className="d-field">
          <span>Al abrir la app</span>
          <select className="d-input" value={abrirEn} onChange={(e) => setAjuste('pantallas.abrir_en', e.target.value)}>
            <option value="ultima">Volver a la última pantalla</option>
            {lista.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </label>
        <label className="d-check">
          <input type="checkbox" checked={engancha} onChange={(e) => setAjuste('pantallas.engancha', e.target.checked)} />
          Pasar de a una pantalla al deslizar
        </label>
        <label className="d-check">
          <input type="checkbox" checked={mostrarHechas} onChange={(e) => setAjuste('tareas.mostrar_hechas', e.target.checked)} />
          Mostrar las tareas hechas
        </label>
      </div>

      <div className="d-set-group">
        <h3 className="d-set-title">Accesos</h3>
        <div className="d-set-links">
          <a href="https://panel.thesortty.dev" target="_blank" rel="noreferrer" className="d-text-btn">Pterodactyl <ExternalLink aria-hidden /></a>
          <a href="https://kuma.thesortty.dev" target="_blank" rel="noreferrer" className="d-text-btn">Uptime Kuma <ExternalLink aria-hidden /></a>
        </div>
      </div>
    </div>
  );
}
