# Bitácora del Portfolio y del panel littlemc

> Estado al día para retomar después de un `/clear`.

## Estado (2026-12-01)

- **Panel `thesortty.dev/dashboard`** (PWA): rediseñado en pantallas con swipe vertical (commits `18aad88` y `1d84d42`, **publicado el 01/12 a las 17:42**). Se publica al pushear `main` (Workers Builds del Worker `sorttydev`).
- **Tareas y ajustes**: Worker aparte `littlemc-tareas` (repo local `~/projects/littlemc-tareas`, D1 `littlemc-tareas`), ya publicado en `littlemc-tareas.thesortty.workers.dev`. El panel le habla por `/api/dashboard/tareas` con los secrets `DASHBOARD_TAREAS_URL` y `DASHBOARD_TAREAS_TOKEN` (ya cargados en `sorttydev`).
- **wrangler**: sesión iniciada en littlemc (cuenta de thesortty@), en `~/.config/.wrangler/config/default.toml`. Usar `npx wrangler@4.162.0`.

## Pantallas

**Swipe horizontal** como el inicio de un celular (desde el 01/12 a la noche): cada pantalla con su propio scroll vertical, puntos abajo al centro con el botón de actualizar, flechas del teclado y fondo con paralaje. Pantallas: Inicio (saludo, problemas, resumen de los dos equipos y de las tareas) · una por equipo de Beszel (littlemc, rock5b) · Juegos y servicios · Mantenimiento · IDEON · Mis cosas · Ajustes (orden, ocultar, dónde abre, enganche, mostrar hechas, accesos).

## Pendientes

1. ~~Publicar~~: hecho el 01/12 (`git push origin main` dispara el deploy).
2. Conectar Google Drive para que la lista IDEON se sincronice sola: app OAuth de Google con contacto@ideon.ar, secrets `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `DRIVE_TAREAS_FOLDER_ID` en `littlemc-tareas`. Averiguar si ideon.ar es Google Workspace (si no, el permiso vence cada 7 días hasta publicar la app de Google).
3. Crear en el Drive `IDEON INTERNO / Tareas` con `LEEME.md` y avisar a Angelo y Celeste para que sus Claude dejen tareas ahí.

## Cómo rehacer / probar

- Local: `DASHBOARD_DEV_BYPASS=1 DASHBOARD_TAREAS_URL=https://littlemc-tareas.thesortty.workers.dev DASHBOARD_TAREAS_TOKEN="$(cat ~/.config/littlemc/tareas_token)" npx next dev -p 3006` y abrir `/dashboard` (el estado del servidor no carga en local porque el gateway exige Access).
- Build: `npx next build`.

## Historial

- **2026-12-14:** el portafolio presenta primero a Gonzalo como editor de video y dev web. Sección `#edicion` (Once y Once, Under Club, ChibiClips, botón al Drive, presupuesto por WhatsApp). La portada muestra el último trabajo de video, y la tarjeta en vivo del servidor pasó al proyecto "Servidor en casa". El servicio técnico quedó más abajo. Miniaturas en `public/edicion/`.

- **2026-12-01 (noche, 3):** arreglado el salto al ocultar o reordenar pantallas (se ancla la pantalla actual antes de pintar) y agregada la vista general: botón de cuadrícula en la barra o mantener apretados los puntos; tarjetas con resumen, ojo para ocultar/mostrar, "Mostrar todas". Probado con la sincronización simulada para no tocar los ajustes reales.

- **2026-12-01 (noche, 2):** pasada de app de celular (commit `5e7ca25`): título grande que se achica en barra al bajar, hojas desde abajo para crear/editar tareas con botón +, interruptores, ajustes en grupos, botones que se hunden, tilde que late y vibración (Android). Probado en local: crear desde la hoja, editar, borrar, barra compacta.

- **2026-12-01 (noche):** swipe horizontal en vez de vertical (commits `e471c07` y `146d63c`), títulos grandes por pantalla y paralaje del fondo. Probado en local: swipe, scroll interno, teclado y volver a la última pantalla.

- **2026-12-01:** panel en pantallas con swipe, los dos equipos, tareas IDEON/mías con sincronización a D1 y modo sin conexión, ajustes sincronizados, service worker que guarda la página. Probado en local (celular simulado, modo oscuro): crear, marcar hecha, recargar, borrar, sin conexión y vuelta.
