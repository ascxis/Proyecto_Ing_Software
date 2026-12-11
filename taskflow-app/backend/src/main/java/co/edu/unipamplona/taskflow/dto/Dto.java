package co.edu.unipamplona.taskflow.dto;

import java.util.List;

/** Objetos de transferencia de la API REST. Los identificadores viajan como texto, como espera la interfaz. */
public final class Dto {
    private Dto() { }

    public record UsuarioDto(String id, String nombre, String correo, String cargo) { }
    public record SesionDto(String token, UsuarioDto usuario) { }
    public record LoginReq(String correo, String clave) { }
    public record RegistroReq(String nombre, String correo, String clave) { }
    public record PerfilReq(String nombre, String cargo) { }
    public record ClaveReq(String actual, String nueva) { }

    public record MiembroDto(String usuarioId, String nombre, String rol) { }
    public record ProyectoDto(String id, String nombre, String descripcion, String fechaLimite, String creadorId,
                              List<MiembroDto> miembros, long totalTareas, long completadas, int avance, List<EtiquetaDto> etiquetas) { }
    public record ProyectoReq(String nombre, String descripcion, String fechaLimite, List<String> miembrosIds) { }
    public record MiembroReq(String usuarioId) { }

    public record TareaDto(String id, String proyectoId, String titulo, String descripcion, String prioridad, String estado,
                           String asignadoId, String fechaLimite, long version, long creadaEn, Long completadaEn,
                           List<String> etiquetasIds, int checklistTotal, int checklistHechos) { }

    public record EtiquetaDto(String id, String proyectoId, String nombre, String color) { }
    public record EtiquetaReq(String nombre, String color) { }
    public record EtiquetasTareaReq(List<String> etiquetasIds) { }
    public record ChecklistItemDto(String id, String tareaId, String texto, boolean hecho, int orden) { }
    public record ChecklistReq(String texto, Boolean hecho) { }
    public record ActividadDto(String id, String proyectoId, String tareaId, String autorId,
                               String autorNombre, String tipo, String detalle, long creadoEn) { }
    /** version: opcional por compatibilidad; si se envía y no coincide con la vigente, la edición responde 409. */
    public record TareaReq(String titulo, String descripcion, String prioridad, String fechaLimite, String asignadoId, Long version) {
        public TareaReq(String titulo, String descripcion, String prioridad, String fechaLimite, String asignadoId) {
            this(titulo, descripcion, prioridad, fechaLimite, asignadoId, null);
        }
    }
    public record EstadoReq(String estado, Long version) { }

    public record ComentarioDto(String id, String tareaId, String autorId, String autorNombre, String texto, long creadoEn) { }
    public record ComentarioReq(String texto) { }
    public record AdjuntoDto(String id, String tareaId, String nombre, String tipo, long tamano,
                             String subidoPorId, String subidoPorNombre, long creadoEn) { }

    public record NotificacionDto(String id, String mensaje, long fecha, boolean leida) { }
}
