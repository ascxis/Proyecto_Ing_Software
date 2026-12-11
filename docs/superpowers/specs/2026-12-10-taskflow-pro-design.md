# TaskFlow «Pro» — diseño y plan (10-dic-2026)

## Intención
Llevar TaskFlow de un MVP académico a una aplicación completa y profesional, sin romper lo que ya funciona: las 105 pruebas de backend, los 18 E2E, el contrato Pact, OpenAPI, el núcleo hexagonal (`CambiarEstadoTarea`), el control de versión (409) y el despliegue en Render (plan gratuito). Mejoras elegidas por el estudiante: las marcadas como imprescindibles en la propuesta del 10-dic.

## Alcance (números de la propuesta)
- **Entrega 1 — base:**
  - 19: confirmar antes de eliminar.
  - 23: celular (Tareas como tarjetas, cronograma legible, menú completo).
  - 24: ventanas accesibles (foco atrapado, Escape, retorno de foco).
  - 26: sesión estable (no cerrar sesión si la API está dormida; `GET /api/usuarios/me`).
  - 29: `SEED=false` por defecto.
  - 11: íconos SVG.
- **Entrega 2 — productividad:**
  - 3: editar tarea con versión (409).
  - 4: editar proyecto (`PUT /api/proyectos/{id}`).
  - 2: panel de detalle de tarea.
  - 13: vencimientos.
  - 17: búsqueda, filtros y orden.
  - 18: rutas con hash.
  - 21: formularios que conservan datos y validan en vivo.
  - 12: dashboard útil.
  - 20: notificaciones (marcar todas; refresco al abrir el menú o al volver a la pestaña).
  - 9: perfil y cambio de contraseña.
  - 31: límite de intentos de inicio de sesión.
- **Entrega 3 — colaboración:**
  - 5: comentarios por tarea.
  - 1 + 30: adjuntos por tarea, con validación en el servidor.

**Fuera de alcance:** subtareas, etiquetas, historial, CSV, arrastrar y soltar, modo oscuro, Ctrl+K, cookie HttpOnly, deshacer, refresco periódico.

## Decisiones (del estudiante o delegadas a Claude)
- **Almacenamiento de adjuntos: PostgreSQL** (decidido por Claude por delegación). Metadatos en la tabla `adjuntos`, bytes en `adjuntos_datos` (bytea), para no cargar contenido al listar. Límites: 5 MB por archivo y 100 MB en total. Tipos permitidos, verificados por firma (magic bytes) y extensión:
  - PNG, JPEG, GIF y WEBP;
  - PDF;
  - DOCX, XLSX y PPTX (ZIP con extensión de Office);
  - TXT, CSV y MD (UTF-8 válido, sin bytes NUL).
- **Descarga:** `Content-Disposition: attachment` y `X-Content-Type-Options: nosniff`. Las imágenes se previsualizan con un `blob:` en el cliente.
- **Permisos:**
  - Ver, comentar y subir: miembros del proyecto.
  - Borrar un comentario: su autor.
  - Borrar un adjunto: quien lo subió o el creador del proyecto.
  - Editar una tarea: el creador del proyecto (regla vigente).
  - Editar un proyecto: su creador.
- **Edición de tarea:** `TareaReq.version` es opcional en el contrato por compatibilidad. Si se envía y no coincide con la versión actual, responde 409. La interfaz siempre la envía.
- **Límite de inicio de sesión:** en memoria, por correo normalizado. 5 fallos en 15 minutos → 429 durante el resto de la ventana. Riesgo aceptado: alguien podría bloquear temporalmente una cuenta ajena (DoS de cuenta). Con una sola instancia no hace falta Redis.
- **Rutas:** hash (`#/proyectos/3`), porque el sitio estático de Render no requiere reglas extra y el mock tampoco.
- **Sin librerías nuevas en el frontend:** íconos SVG propios y gráficos con CSS.
- **Migración V2 de Flyway** para comentarios y adjuntos. En Render, la base existente ya está en la línea base 1, así que V2 se aplica normalmente.

## Restricciones
- Render gratuito: el sistema de archivos es efímero (por eso PostgreSQL), la base es de 1 GB y caduca a los 30 días, la API tiene 512 MB y 0,1 CPU y se duerme a los 15 minutos.
- Reglas de capas vigentes (`ReglasDeDependenciaTest`): `service` no importa `web` ni HTTP; `core` no usa framework.
- El mock server debe replicar los endpoints nuevos para los E2E.

## Plan de implementación
1. **Rama `feat/taskflow-pro` (Claude):**
   - backend: `SEED`, `/usuarios/me`, perfil y clave, `PUT` de proyecto, versión en el `PUT` de tarea, leer todas, límite de inicio de sesión;
   - frontend: entregas 1 y 2;
   - mock server y E2E.
2. **Rama `feat/colaboracion-backend` (Codex, en una copia aislada):** V2, entidades, servicios, controladores y pruebas de comentarios y adjuntos. Claude la revisa antes de integrarla.
3. **Integración (Claude):** fusionar la rama de Codex, hacer el frontend de comentarios y adjuntos, mock, E2E, OpenAPI y la cuenta de casos en `e2e.yml`.
4. **Verificación:**
   - `mvn test`, E2E y build;
   - capturas en escritorio y en celular;
   - consola sin errores;
   - revisión final de Codex.
5. **PR a `main`:** la fusiona el estudiante.
