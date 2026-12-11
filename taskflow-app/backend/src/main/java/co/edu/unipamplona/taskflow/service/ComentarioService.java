package co.edu.unipamplona.taskflow.service;

import co.edu.unipamplona.taskflow.core.ReglaNegocioException;
import co.edu.unipamplona.taskflow.domain.*;
import co.edu.unipamplona.taskflow.dto.Dto.ComentarioDto;
import co.edu.unipamplona.taskflow.repo.ComentarioRepository;
import co.edu.unipamplona.taskflow.repo.UsuarioRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import static co.edu.unipamplona.taskflow.core.ReglaNegocioException.Tipo.*;

@Service
public class ComentarioService {
    private final ComentarioRepository comentarios;
    private final TareaService tareas;
    private final UsuarioRepository usuarios;
    private final NotificacionService notificaciones;
    private final ActividadService actividad;

    public ComentarioService(ComentarioRepository comentarios, TareaService tareas, UsuarioRepository usuarios,
                             NotificacionService notificaciones, ActividadService actividad) {
        this.comentarios = comentarios;
        this.tareas = tareas;
        this.usuarios = usuarios;
        this.notificaciones = notificaciones;
        this.actividad = actividad;
    }

    @Transactional(readOnly = true)
    public List<ComentarioDto> listar(Long uid, Long tareaId) {
        tareas.cargar(tareaId, uid);
        return comentarios.findByTareaIdOrderByCreadoEnAscIdAsc(tareaId).stream().map(Mapeo::comentario).toList();
    }

    @Transactional
    public ComentarioDto crear(Long uid, Long tareaId, String texto) {
        Tarea tarea = tareas.cargar(tareaId, uid);
        String limpio = texto == null ? "" : texto.strip();
        if (limpio.isEmpty() || limpio.length() > 2000)
            throw new ReglaNegocioException(ENTRADA_INVALIDA, "El comentario debe tener entre 1 y 2000 caracteres");

        if (limpio.indexOf('\0') >= 0)
            throw new ReglaNegocioException(ENTRADA_INVALIDA, "El comentario contiene un carácter inválido");

        Usuario autor = usuarios.getReferenceById(uid);
        Comentario comentario = comentarios.save(new Comentario(tarea, autor, limpio));
        Usuario asignado = tarea.getAsignado();
        Usuario creador = tarea.getProyecto().getCreador();
        String mensaje = autor.getNombre() + " comentó en \"" + tarea.getTitulo() + "\"";
        actividad.registrar(tarea.getProyecto(), tareaId, autor, Actividad.Tipo.COMENTARIO, mensaje + ": " + limpio);
        if (!creador.getId().equals(uid)) notificaciones.crear(creador, mensaje);
        if (asignado != null && !asignado.getId().equals(uid) && !asignado.getId().equals(creador.getId()))
            notificaciones.crear(asignado, mensaje);

        return Mapeo.comentario(comentario);
    }

    @Transactional
    public void eliminar(Long uid, Long comentarioId) {
        Comentario comentario = comentarios.findById(comentarioId)
                .orElseThrow(() -> new ReglaNegocioException(NO_ENCONTRADA, "Comentario no encontrado"));
        tareas.cargar(comentario.getTarea().getId(), uid);
        if (!comentario.getAutor().getId().equals(uid))
            throw new ReglaNegocioException(PROHIBIDO, "Solo el autor puede eliminar el comentario");
        comentarios.delete(comentario);
    }
}
