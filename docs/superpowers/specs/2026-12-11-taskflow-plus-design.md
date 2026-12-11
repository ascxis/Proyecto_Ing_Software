# TaskFlow Plus — diseño (11-dic-2026)

## Intención
Tras TaskFlow Pro (PR #45) el estudiante considera que la página "se queda corta" y pidió que Claude eligiera y construyera
los apartados más recomendables, hasta dejar la página publicada en Render. Objetivo: que la aplicación se sienta completa
para un equipo (planear, seguir el avance, entender qué pasó) y luzca en una demostración, sin romper lo existente.

## Alcance (elegido por Claude)
1. **Reportes** (vista nueva `#/reportes`): KPIs, completadas por semana (8 semanas, por `completadaEn`), carga abierta por
   persona, estado por proyecto (barras apiladas), vencimientos próximas 4 semanas; **exportar CSV** de las tareas filtradas.
2. **Calendario** (vista nueva `#/calendario`): mes con tareas por fecha límite; en celular, lista por día.
3. **Checklist** de pasos por tarea (crear, marcar, renombrar, borrar); progreso `hechos/total` en tarjetas.
4. **Etiquetas** por proyecto (nombre ≤ 40, color de una paleta fija); asignación a tareas; filtro por etiqueta.
5. **Actividad**: registro de eventos; historial en el panel de tarea, pestaña en el proyecto y "Actividad reciente" en el dashboard.
6. **Arrastrar y soltar** en el tablero para cambiar estado (solo el asignado, RN-02; el selector sigue como alternativa accesible).

### No-objetivos
Modo oscuro (toca todos los componentes, poco valor relativo); chat en tiempo real (API gratuita que se duerme);
dependencias nuevas de frontend (gráficas en SVG propio).

## Reglas
- Checklist: lo leen los miembros; lo modifican el creador del proyecto y el asignado. Texto 1..255. Máx. 50 pasos por tarea.
- Etiquetas: las leen los miembros; crear/renombrar/borrar y asignar a tareas solo el creador. Máx. 20 por proyecto,
  nombre único por proyecto sin distinguir mayúsculas. Colores: `gris, rojo, naranja, amarillo, verde, azul, indigo, violeta, rosa`.
- Actividad: la leen los miembros del proyecto; la escribe el servidor en cada acción; no se edita. Detalle ≤ 525.
- `completadaEn`: se fija al pasar a COMPLETADA y se borra al salir de ese estado.

## Datos (Flyway V3)
`tareas.completada_en`, `checklist_items`, `etiquetas`, `tarea_etiquetas`, `actividades`; todo con borrado en cascada desde
tarea/proyecto. `TareaDto` añade `creadaEn`, `completadaEn`, `etiquetasIds`, `checklistTotal`, `checklistHechos` (cálculo por
lotes, sin N+1). `ProyectoDto` añade `etiquetas`.

## Reparto
Backend: Codex en rama propia, revisado por Claude. Frontend, mock, E2E, OpenAPI e integración: Claude. Revisión final: Codex.
