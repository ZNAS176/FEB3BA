# FEB3 BA

Estadísticas avanzadas de equipos y jugadores del grupo B-A de Tercera FEB, calculadas a partir de las actas finales de la FEB.

- App web instalable (PWA) con el logo de la competición como icono.
- `scripts/update.mjs` descarga las actas nuevas y actualiza `data.json`.
- `.github/workflows/update.yml` lo ejecuta de forma automática tras los partidos del fin de semana y publica en GitHub Pages.

## Puesta en marcha
1. Settings → Pages → Source: **GitHub Actions**.
2. Actions → "Actualizar datos y publicar" → Run workflow.
3. Abre la URL de Pages en el móvil y usa "Añadir a pantalla de inicio".

## Dos bloques

- **Estadística**: Equipos, Jugadores, Cuartos, Partidos, Informe, Comparar y Guía.
- **Liga** (seguimiento): Mi equipo (próximo partido, último resultado, cambios de horario), Calendario,
  Resultados por jornada (tocar un partido abre su estadística), Clasificación (calculada con las actas) y
  Vs liga (equipo frente a la media del grupo y ranking por métrica).
- `calendario.json` guarda el calendario completo (26 jornadas). `scripts/calendario.mjs` revisa a diario
  los partidos de los próximos 12 días y anota los cambios de fecha u hora.

## Tercer bloque: Jugadores y árbitros

- **Plantilla**: cada jugador del equipo con su perfil (creador, interior, tirador, anotador), puntos fuertes y a mejorar.
- **Ficha**: puntos fuertes y débiles frente a la liga, consejos para el entrenador (cómo defenderle, cómo aprovecharle,
  gestión y tendencia), perfil por percentiles, tiro por zonas con gráfico (acumulado o por partido), partido a partido,
  faltas, técnicas y árbitros.
- **Árbitros**: faltas, libres y técnicas por partido de cada árbitro, balance local/visitante, jugadores a los que más pita
  y listado de técnicas y faltas graves por jugador.
- `faltas.json` guarda árbitros y faltas de cada partido (`scripts/faltas.mjs`). El tiro por jugador sale de `shots.json`
  (dorsal del tirador cruzado con el acta).
