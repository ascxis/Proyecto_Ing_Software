package co.edu.unipamplona.taskflow.service;

import co.edu.unipamplona.taskflow.core.ReglaNegocioException;
import co.edu.unipamplona.taskflow.domain.*;
import co.edu.unipamplona.taskflow.dto.Dto.*;
import co.edu.unipamplona.taskflow.repo.ChecklistRepository;
import co.edu.unipamplona.taskflow.repo.TareaEtiquetaRepository;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/** Conversión entre entidades y DTO (la interfaz usa ids como texto y fechas «aaaa-mm-dd» o vacío). */
@Component
final class Mapeo {
    private final ChecklistRepository checklist;
    private final TareaEtiquetaRepository vinculos;

    Mapeo(ChecklistRepository checklist, TareaEtiquetaRepository vinculos) {
        this.checklist = checklist;
        this.vinculos = vinculos;
    }

    TareaDto tarea(Tarea tarea) { return tareas(List.of(tarea)).getFirst(); }

    List<TareaDto> tareas(List<Tarea> tareas) {
        if (tareas.isEmpty()) return List.of();
        List<Long> ids = tareas.stream().map(Tarea::getId).toList();
        Map<Long, ChecklistRepository.Conteo> conteos = checklist.contarPorTareas(ids).stream()
                .collect(Collectors.toMap(ChecklistRepository.Conteo::getTareaId, Function.identity()));
        Map<Long, List<String>> etiquetas = vinculos.listarPorTareas(ids).stream()
                .collect(Collectors.groupingBy(TareaEtiquetaRepository.Vinculo::getTareaId,
                        Collectors.mapping(v -> v.getEtiquetaId().toString(), Collectors.toList())));
        return tareas.stream().map(t -> tarea(t, conteos.get(t.getId()), etiquetas.getOrDefault(t.getId(), List.of()))).toList();
    }

    static UsuarioDto usuario(Usuario u) { return new UsuarioDto(String.valueOf(u.getId()), u.getNombre(), u.getCorreo(), u.getCargo()); }

    private static TareaDto tarea(Tarea t, ChecklistRepository.Conteo conteo, List<String> etiquetas) {
        return new TareaDto(String.valueOf(t.getId()), String.valueOf(t.getProyecto().getId()), t.getTitulo(), t.getDescripcion(),
                t.getPrioridad().name(), t.getEstado().name(), t.getAsignado() == null ? null : String.valueOf(t.getAsignado().getId()),
                t.getFechaLimite() == null ? "" : t.getFechaLimite().toString(), t.getVersion(), t.getCreadaEn().toEpochMilli(),
                t.getCompletadaEn() == null ? null : t.getCompletadaEn().toEpochMilli(), etiquetas,
                conteo == null ? 0 : conteo.getTotal(), conteo == null ? 0 : conteo.getHechos());
    }

    static EtiquetaDto etiqueta(Etiqueta e) {
        return new EtiquetaDto(e.getId().toString(), e.getProyecto().getId().toString(), e.getNombre(), e.getColor());
    }

    static ChecklistItemDto paso(ChecklistItem c) {
        return new ChecklistItemDto(c.getId().toString(), c.getTarea().getId().toString(), c.getTexto(), c.isHecho(), c.getOrden());
    }

    static ActividadDto actividad(Actividad a) {
        return new ActividadDto(a.getId().toString(), a.getProyecto().getId().toString(),
                a.getTareaId() == null ? null : a.getTareaId().toString(), a.getAutor().getId().toString(),
                a.getAutor().getNombre(), a.getTipo().name(), a.getDetalle(), a.getCreadoEn().toEpochMilli());
    }

    static ComentarioDto comentario(Comentario c) {
        return new ComentarioDto(String.valueOf(c.getId()), String.valueOf(c.getTarea().getId()),
                String.valueOf(c.getAutor().getId()), c.getAutor().getNombre(), c.getTexto(), c.getCreadoEn().toEpochMilli());
    }

    static AdjuntoDto adjunto(Adjunto a) {
        return new AdjuntoDto(String.valueOf(a.getId()), String.valueOf(a.getTarea().getId()), a.getNombre(), a.getTipo(),
                a.getTamano(), String.valueOf(a.getSubidoPor().getId()), a.getSubidoPor().getNombre(), a.getCreadoEn().toEpochMilli());
    }

    static NotificacionDto notificacion(Notificacion n) {
        return new NotificacionDto(String.valueOf(n.getId()), n.getMensaje(), n.getFecha().toEpochMilli(), n.isLeida());
    }

    static Long id(String texto) {
        try { return Long.valueOf(texto); }
        catch (NumberFormatException | NullPointerException e) { throw new ReglaNegocioException(ReglaNegocioException.Tipo.NO_ENCONTRADA, "No encontrado"); }
    }

    static LocalDate fecha(String texto) {
        if (texto == null || texto.isBlank()) return null;
        try { return LocalDate.parse(texto); }
        catch (DateTimeParseException e) { throw new ReglaNegocioException(ReglaNegocioException.Tipo.ENTRADA_INVALIDA, "Fecha inválida (use aaaa-mm-dd)"); }
    }

    static Prioridad prioridad(String texto) {
        if (texto == null || texto.isBlank()) return Prioridad.MEDIA;
        try { return Prioridad.valueOf(texto); }
        catch (IllegalArgumentException e) { throw new ReglaNegocioException(ReglaNegocioException.Tipo.ENTRADA_INVALIDA, "Prioridad inválida"); }
    }
}
