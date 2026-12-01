'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ExternalLink, Eye, EyeOff, RefreshCw } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { getAjuste, setAjuste, useTareas } from './tareas-store';

// Pantallas completas que se pasan con swipe HORIZONTAL, como el inicio de un celular (scroll-snap en x).
// Cada pantalla tiene su propio scroll vertical. Abajo, los puntos de página y el botón de actualizar.
// El orden, las ocultas, dónde abre y si "engancha" de a una pantalla se guardan como ajustes
// (sincronizados entre dispositivos). La última pantalla vista queda solo en este dispositivo.

// `titulo`: título grande arriba de la pantalla. Se omite donde ya hay encabezado propio (inicio, equipos).
export type Pantalla = { id: string; label: string; icon: LucideIcon; titulo?: string; fija?: boolean; contenido: React.ReactNode };

const ULTIMA = 'littlemc:pantalla';

export function ordenarPantallas(todas: Pantalla[], orden: string[], ocultas: string[]) {
  const pos = (id: string) => {
    const i = orden.indexOf(id);
    return i === -1 ? 1000 + todas.findIndex((p) => p.id === id) : i;
  };
  return [...todas].sort((a, b) => pos(a.id) - pos(b.id)).filter((p) => p.fija || !ocultas.includes(p.id));
}

// Contenedor horizontal (uno solo en la página). Lo usan irA() y el teclado.
const PAGINAS = 'd-pages';
const paginas = () => document.getElementById(PAGINAS);

export function irA(id: string, suave = true) {
  const cont = paginas();
  const el = document.getElementById(`p-${id}`);
  if (!cont || !el) return;
  cont.scrollTo({ left: el.offsetLeft, behavior: suave ? 'smooth' : ('instant' as ScrollBehavior) });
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
    if (destino !== pantallas[0].id) requestAnimationFrame(() => irA(destino, false));
  }, [pantallas, abrirEn]);

  // Qué pantalla se está viendo.
  useEffect(() => {
    const root = paginas();
    if (!root) return;
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const id = e.target.id.slice(2);
          setActual(id);
          try {
            localStorage.setItem(ULTIMA, id);
          } catch {}
        }
      },
      { root, threshold: 0.6 },
    );
    pantallas.forEach((p) => {
      const el = document.getElementById(`p-${p.id}`);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [pantallas]);

  // El fondo de luz se corre más lento que las pantallas, como el fondo de pantalla de un celular.
  useEffect(() => {
    const root = paginas();
    const dash = root?.closest('.dash') as HTMLElement | null;
    if (!root || !dash || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const mover = () => {
      raf = 0;
      const max = root.scrollWidth - root.clientWidth;
      dash.style.setProperty('--d-pager', max > 0 ? (root.scrollLeft / max).toFixed(4) : '0');
    };
    const alScroll = () => {
      if (!raf) raf = requestAnimationFrame(mover);
    };
    mover();
    root.addEventListener('scroll', alScroll, { passive: true });
    return () => {
      root.removeEventListener('scroll', alScroll);
      cancelAnimationFrame(raf);
    };
  }, [pantallas.length]);

  // Al bajar dentro de una pantalla, el título grande se convierte en una barra chica arriba.
  useEffect(() => {
    const limpiar: (() => void)[] = [];
    pantallas.forEach((p) => {
      const el = document.getElementById(`p-${p.id}`);
      if (!el || !p.titulo) return;
      const alScroll = () => {
        const compacto = el.scrollTop > 44 ? '1' : '0';
        if (el.dataset.compacto !== compacto) el.dataset.compacto = compacto;
      };
      el.addEventListener('scroll', alScroll, { passive: true });
      limpiar.push(() => el.removeEventListener('scroll', alScroll));
    });
    return () => limpiar.forEach((f) => f());
  }, [pantallas]);

  // Flechas ← → del teclado (salvo mientras se escribe).
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      const i = pantallas.findIndex((p) => p.id === actual);
      const sig = pantallas[i + (e.key === 'ArrowRight' ? 1 : -1)];
      if (sig) {
        e.preventDefault();
        irA(sig.id);
      }
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [pantallas, actual]);

  const indice = Math.max(0, pantallas.findIndex((p) => p.id === actual));

  return (
    <>
      <div id={PAGINAS} className="d-pages" data-snap={engancha ? '1' : '0'}>
        {pantallas.map((p) => (
          <section
            key={p.id}
            id={`p-${p.id}`}
            className={`d-page d-page-${p.id.startsWith('equipo-') ? 'equipo' : p.id}`}
            aria-label={p.label}
            aria-roledescription="pantalla"
          >
            {p.titulo && (
              <div className="d-page-bar" aria-hidden>
                <span>{p.titulo}</span>
              </div>
            )}
            <div className="d-page-body">
              {p.titulo && <h1 className="d-page-title">{p.titulo}</h1>}
              {p.contenido}
            </div>
          </section>
        ))}
      </div>
      <nav className="d-pager d-glass" aria-label={`Pantalla ${indice + 1} de ${pantallas.length}: ${pantallas[indice]?.label ?? ''}`}>
        <button type="button" onClick={onRefrescar} disabled={refrescando} aria-label="Actualizar el estado del servidor" className="d-pager-refresh">
          <RefreshCw className={refrescando ? 'd-spin' : ''} aria-hidden />
        </button>
        <span className="d-pager-dots">
          {pantallas.map((p) => (
            <a
              key={p.id}
              href={`#p-${p.id}`}
              aria-label={p.label}
              title={p.label}
              aria-current={p.id === actual ? 'page' : undefined}
              onClick={(e) => {
                e.preventDefault();
                irA(p.id);
              }}
            >
              <span aria-hidden />
            </a>
          ))}
        </span>
      </nav>
    </>
  );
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
      <p className="d-tile-sub">Se guardan en este dispositivo y se sincronizan con los demás.</p>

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
        <div className="d-form-group">
          <label className="d-switch-row">
            <span>Encajar cada pantalla al deslizar</span>
            <input type="checkbox" role="switch" className="d-switch" checked={engancha} onChange={(e) => setAjuste('pantallas.engancha', e.target.checked)} />
          </label>
          <label className="d-switch-row">
            <span>Mostrar las tareas hechas</span>
            <input type="checkbox" role="switch" className="d-switch" checked={mostrarHechas} onChange={(e) => setAjuste('tareas.mostrar_hechas', e.target.checked)} />
          </label>
        </div>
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
