package co.edu.unipamplona.taskflow.service;

import co.edu.unipamplona.taskflow.core.CambiarEstadoTarea;
import co.edu.unipamplona.taskflow.core.ReglaNegocioException;
import co.edu.unipamplona.taskflow.domain.*;
import co.edu.unipamplona.taskflow.dto.Dto.*;
import co.edu.unipamplona.taskflow.repo.*;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TareaService {
    private final TareaRepository tareas;
    private final ProyectoService proyectos;
    private final MiembroRepository miembros;
    private final UsuarioRepository usuarios;
    private final NotificacionService notificaciones;
    private final CambiarEstadoTarea casoCambiarEstado;
    private final TelemetriaCambioEstado telemetria;

    public TareaService(TareaRepository tareas, ProyectoService proyectos, MiembroRepository miembros,
                        UsuarioRepository usuarios, NotificacionService notificaciones, CambiarEstadoTarea casoCambiarEstado,
                        TelemetriaCambioEstado telemetria) {
        this.tareas = tareas; this.proyectos = proyectos; this.miembros = miembros; this.usuarios = usuarios; this.notificaciones = notificaciones; this.casoCambiarEstado = casoCambiarEstado;
        this.telemetria = telemetria;
    }

    @Transactional(readOnly = true)
    public List<TareaDto> deUsuario(Long uid) { return tareas.deUsuario(uid).stream().map(Mapeo::tarea).toList(); }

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
        return Mapeo.tarea(t);
    }

    private Tarea cargar(Long tid, Long uid) {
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
            try {
                casoCambiarEstado.ejecutar(uid, tid, r.estado(), r.version());
                telemetria.exito(tid, r.estado());
            } catch (ReglaNegocioException e) {
                telemetria.rechazo(tid, r.estado(), e.tipo().name().toLowerCase());
                throw e;                                  // la capa web decide el código HTTP (SW III, guía 05)
            }
            return Mapeo.tarea(cargar(tid, uid));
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
        Usuario nuevo = r.asignadoId() == null ? t.getAsignado() : asignable(p, r.asignadoId());   // "" quita la asignación
        t.actualizar(r.titulo(), r.descripcion(), r.prioridad() == null ? null : Mapeo.prioridad(r.prioridad()), r.fechaLimite() == null ? t.getFechaLimite() : Mapeo.fecha(r.fechaLimite()));   // N7: ausente = conservar; "" = quitar
        t.setAsignado(nuevo);
        if (nuevo != null && !nuevo.getId().equals(anterior)) notificarAsignacion(nuevo, t, p);
        return Mapeo.tarea(tareas.saveAndFlush(t));
    }

    @Transactional
    public void eliminar(Long uid, Long tid) {
        Tarea t = cargar(tid, uid);
        exigirCreador(t.getProyecto(), uid, "eliminar");
        tareas.delete(t);
    }
}
