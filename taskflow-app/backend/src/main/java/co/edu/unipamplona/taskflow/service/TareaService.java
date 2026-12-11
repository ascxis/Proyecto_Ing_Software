package co.edu.unipamplona.taskflow.service;

import co.edu.unipamplona.taskflow.core.CambiarEstadoTarea;
import co.edu.unipamplona.taskflow.core.ReglaNegocioException;
import co.edu.unipamplona.taskflow.core.TareaVista;
import co.edu.unipamplona.taskflow.domain.*;
import co.edu.unipamplona.taskflow.dto.Dto.*;
import co.edu.unipamplona.taskflow.repo.*;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import static co.edu.unipamplona.taskflow.domain.Actividad.Tipo.*;

@Service
public class TareaService {
    private final TareaRepository tareas;
    private final ProyectoService proyectos;
    private final MiembroRepository miembros;
    private final UsuarioRepository usuarios;
    private final NotificacionService notificaciones;
    private final CambiarEstadoTarea casoCambiarEstado;
    private final TelemetriaCambioEstado telemetria;
    private final Mapeo mapeo;
    private final ActividadService actividad;
    private final EtiquetaRepository etiquetas;
    private final TareaEtiquetaRepository vinculos;

    public TareaService(TareaRepository tareas, ProyectoService proyectos, MiembroRepository miembros,
                        UsuarioRepository usuarios, NotificacionService notificaciones, CambiarEstadoTarea casoCambiarEstado,
                        TelemetriaCambioEstado telemetria, Mapeo mapeo, ActividadService actividad,
                        EtiquetaRepository etiquetas, TareaEtiquetaRepository vinculos) {
        this.tareas = tareas; this.proyectos = proyectos; this.miembros = miembros; this.usuarios = usuarios; this.notificaciones = notificaciones; this.casoCambiarEstado = casoCambiarEstado;
        this.telemetria = telemetria;
        this.mapeo = mapeo;
        this.actividad = actividad;
        this.etiquetas = etiquetas;
        this.vinculos = vinculos;
    }

    @Transactional(readOnly = true)
    public List<TareaDto> deUsuario(Long uid) { return mapeo.tareas(tareas.deUsuario(uid)); }

    @Transactional(readOnly = true)
    public List<TareaDto> deProyecto(Long uid, Long pid) {
        proyectos.cargarVisible(pid, uid);
        return mapeo.tareas(tareas.findByProyectoId(pid));
    }

    @Transactional(readOnly = true)
    public List<ActividadDto> actividad(Long uid, Long tid) {
        cargar(tid, uid);
        return actividad.deTarea(tid);
    }

    private Usuario asignable(Proyecto p, String asignadoId) {
        if (asignadoId == null || asignadoId.isBlank()) return null;
        Long id = Mapeo.id(asignadoId);
        if (!p.tieneMiembro(id)) throw new ReglaNegocioException(ReglaNegocioException.Tipo.ENTRADA_INVALIDA, "Solo se puede asignar a un miembro del proyecto (RN-01)");
        return usuarios.findById(id).orElseThrow(() -> new ReglaNegocioException(ReglaNegocioException.Tipo.NO_ENCONTRADA, "Usuario no encontrado"));
    }

    // Helpers privados (refactor preventivo, guía 15): sin @Transactional; se ejecutan dentro de la transacción del método público.
    private static void exigirCreador(Proyecto p, Long uid, String accion) {
        if (!p.getCreador().getId().equals(uid)) throw new ReglaNegocioException(ReglaNegocioException.Tipo.PROHIBIDO, "Solo el creador del proyecto puede " + accion + " tareas");
    }

    private void notificarAsignacion(Usuario destino, Tarea t, Proyecto p) {
        notificaciones.crear(destino, "Se te asignó la tarea \"" + t.getTitulo() + "\" en " + p.getNombre());
    }

    @Transactional
    public TareaDto crear(Long uid, Long pid, TareaReq r) {
        Proyecto p = proyectos.cargar(pid, uid);
        Usuario asignado = asignable(p, r.asignadoId());
        Tarea t = tareas.save(FabricaTarea.crear(p, r.titulo(), r.descripcion(), Mapeo.prioridad(r.prioridad()), Mapeo.fecha(r.fechaLimite()), asignado));
        if (asignado != null) notificarAsignacion(asignado, t, p);
        Usuario autor = usuarios.getReferenceById(uid);
        actividad.registrar(p, t.getId(), autor, TAREA_CREADA, autor.getNombre() + " creó la tarea \"" + t.getTitulo() + "\"");
        return mapeo.tarea(t);
    }

    Tarea cargar(Long tid, Long uid) {
        Tarea t = tareas.findById(tid).orElseThrow(() -> new ReglaNegocioException(ReglaNegocioException.Tipo.NO_ENCONTRADA, "Tarea no encontrada"));
        if (!miembros.existsByProyectoIdAndUsuarioId(t.getProyecto().getId(), uid)) throw new ReglaNegocioException(ReglaNegocioException.Tipo.NO_ENCONTRADA, "Tarea no encontrada");
        return t;
    }

    /**
     * Delegado al núcleo hexagonal (core.CambiarEstadoTarea): RN-02, RN-05, RN-09 y control de versión viven allí,
     * sin dependencias de Spring/JPA. Los errores de negocio se propagan tipados; ApiExceptionHandler los traduce a HTTP.
     */
    /**
     * Endpoint crítico (guía 13 de SW II). La telemetría (span, Timer, contador y log JSON) vive en
     * TelemetriaCambioEstado desde SW III, guía 09: aquí solo queda la coordinación del caso de uso.
     */
    @Transactional
    public TareaDto cambiarEstado(Long uid, Long tid, EstadoReq r) {
        return telemetria.observar(r.estado(), () -> {
            TareaVista resultado;
            try {
                resultado = casoCambiarEstado.ejecutar(uid, tid, r.estado(), r.version());
                telemetria.exito(tid, r.estado());
            } catch (ReglaNegocioException e) {
                telemetria.rechazo(tid, r.estado(), e.tipo().name().toLowerCase());
                throw e;                                  // la capa web decide el código HTTP (SW III, guía 05)
            }
            Tarea tarea = cargar(tid, uid);
            // El caso de uso conserva la versión cuando se solicita el estado vigente.
            if (resultado.version() != r.version()) {
                Usuario autor = tarea.getAsignado();
                actividad.registrar(tarea.getProyecto(), tid, autor, ESTADO_CAMBIADO,
                        autor.getNombre() + " cambió \"" + tarea.getTitulo() + "\" a " + resultado.estado().texto());
            }
            return mapeo.tarea(tarea);
        });
    }

    @Transactional
    public TareaDto editar(Long uid, Long tid, TareaReq r) {
        Tarea t = cargar(tid, uid);
        Proyecto p = t.getProyecto();
        exigirCreador(p, uid, "editar");
        if (r.version() != null && !r.version().equals(t.getVersion()))      // edición sobre una versión vieja: no se pisa el cambio ajeno
            throw new ReglaNegocioException(ReglaNegocioException.Tipo.CONFLICTO, "La tarea fue modificada por otra persona; recarga e intenta de nuevo");
        Long anterior = t.getAsignado() == null ? null : t.getAsignado().getId();
        Long versionPrevia = t.getVersion();
        Usuario nuevo = r.asignadoId() == null ? t.getAsignado() : asignable(p, r.asignadoId());   // "" quita la asignación
        t.actualizar(r.titulo(), r.descripcion(), r.prioridad() == null ? null : Mapeo.prioridad(r.prioridad()), r.fechaLimite() == null ? t.getFechaLimite() : Mapeo.fecha(r.fechaLimite()));   // N7: ausente = conservar; "" = quitar
        t.setAsignado(nuevo);
        if (nuevo != null && !nuevo.getId().equals(anterior)) notificarAsignacion(nuevo, t, p);
        Tarea guardada = tareas.saveAndFlush(t);
        if (!java.util.Objects.equals(versionPrevia, guardada.getVersion())) {   // sin cambios reales no se registra actividad
            Usuario autor = p.getCreador();
            actividad.registrar(p, tid, autor, TAREA_EDITADA, autor.getNombre() + " editó la tarea \"" + t.getTitulo() + "\"");
        }
        return mapeo.tarea(guardada);
    }

    @Transactional
    public void eliminar(Long uid, Long tid) {
        Tarea t = cargar(tid, uid);
        exigirCreador(t.getProyecto(), uid, "eliminar");
        Usuario autor = t.getProyecto().getCreador();
        actividad.registrar(t.getProyecto(), tid, autor, TAREA_ELIMINADA, autor.getNombre() + " eliminó la tarea \"" + t.getTitulo() + "\"");
        tareas.delete(t);
    }

    @Transactional
    public TareaDto reemplazarEtiquetas(Long uid, Long tid, EtiquetasTareaReq req) {
        // Orden de bloqueo tarea → proyecto, el mismo que sigue cambiarEstado (fila de la tarea y luego la FK de
        // actividades hacia el proyecto): con el orden inverso ambas transacciones podían interbloquearse.
        if (tareas.bloquear(tid) == null)
            throw new ReglaNegocioException(ReglaNegocioException.Tipo.NO_ENCONTRADA, "Tarea no encontrada");
        Tarea tarea = cargar(tid, uid);
        Proyecto proyecto = tarea.getProyecto();
        ProyectoService.exigirCreador(proyecto, uid, "puede cambiar las etiquetas de la tarea");
        proyectos.bloquear(proyecto.getId());

        if (req.etiquetasIds() == null) throw etiquetasInvalidas();
        Set<Long> ids = new LinkedHashSet<>();
        for (String id : req.etiquetasIds()) {
            try { ids.add(Long.valueOf(id)); }
            catch (NumberFormatException e) { throw etiquetasInvalidas(); }
        }
        List<Etiqueta> nuevas = ids.isEmpty() ? List.of() : etiquetas.findByProyectoIdAndIdIn(proyecto.getId(), List.copyOf(ids));
        if (nuevas.size() != ids.size()) throw etiquetasInvalidas();

        List<TareaEtiqueta> anteriores = vinculos.findByTareaId(tid);
        var quitar = anteriores.stream().filter(v -> !ids.contains(v.getEtiqueta().getId())).toList();
        anteriores.forEach(v -> ids.remove(v.getEtiqueta().getId()));
        var agregar = nuevas.stream().filter(e -> ids.contains(e.getId())).map(e -> new TareaEtiqueta(tarea, e)).toList();
        if (!quitar.isEmpty() || !agregar.isEmpty()) {
            vinculos.deleteAll(quitar);
            vinculos.saveAll(agregar);
            Usuario autor = proyecto.getCreador();
            actividad.registrar(proyecto, tid, autor, ETIQUETAS_CAMBIADAS,
                    autor.getNombre() + " cambió las etiquetas de \"" + tarea.getTitulo() + "\"");
        }
        return mapeo.tarea(tarea);
    }

    private static ReglaNegocioException etiquetasInvalidas() {
        return new ReglaNegocioException(ReglaNegocioException.Tipo.ENTRADA_INVALIDA,
                "Todas las etiquetas deben pertenecer al proyecto de la tarea");
    }
}
