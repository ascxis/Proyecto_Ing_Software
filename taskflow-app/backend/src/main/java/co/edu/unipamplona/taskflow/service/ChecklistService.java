package co.edu.unipamplona.taskflow.service;

import co.edu.unipamplona.taskflow.core.ReglaNegocioException;
import co.edu.unipamplona.taskflow.domain.ChecklistItem;
import co.edu.unipamplona.taskflow.domain.Tarea;
import co.edu.unipamplona.taskflow.domain.Usuario;
import co.edu.unipamplona.taskflow.dto.Dto.*;
import co.edu.unipamplona.taskflow.repo.ChecklistRepository;
import co.edu.unipamplona.taskflow.repo.TareaRepository;
import co.edu.unipamplona.taskflow.repo.UsuarioRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import static co.edu.unipamplona.taskflow.core.ReglaNegocioException.Tipo.*;
import static co.edu.unipamplona.taskflow.domain.Actividad.Tipo.PASO_COMPLETADO;

@Service
public class ChecklistService {
    private final ChecklistRepository pasos;
    private final TareaRepository tareas;
    private final TareaService acceso;
    private final UsuarioRepository usuarios;
    private final ActividadService actividad;

    public ChecklistService(ChecklistRepository pasos, TareaRepository tareas, TareaService acceso,
                            UsuarioRepository usuarios, ActividadService actividad) {
        this.pasos = pasos;
        this.tareas = tareas;
        this.acceso = acceso;
        this.usuarios = usuarios;
        this.actividad = actividad;
    }

    @Transactional(readOnly = true)
    public List<ChecklistItemDto> listar(Long uid, Long tareaId) {
        acceso.cargar(tareaId, uid);
        return pasos.findByTareaIdOrderByOrdenAscIdAsc(tareaId).stream().map(Mapeo::paso).toList();
    }

    @Transactional
    public ChecklistItemDto crear(Long uid, Long tareaId, ChecklistReq req) {
        // Se bloquea la tarea ANTES de comprobar el permiso: así una reasignación concurrente no deja al asignado
        // anterior añadir pasos, y además se serializan el conteo y el orden de las altas de una misma tarea.
        if (tareas.bloquear(tareaId) == null) throw new ReglaNegocioException(NO_ENCONTRADA, "Tarea no encontrada");
        Tarea tarea = acceso.cargar(tareaId, uid);
        exigirEditor(tarea, uid);
        String texto = validarTexto(req.texto());
        if (pasos.countByTareaId(tareaId) >= 50)
            throw new ReglaNegocioException(CONFLICTO, "El checklist admite hasta 50 pasos por tarea");
        return Mapeo.paso(pasos.save(new ChecklistItem(tarea, texto, pasos.ultimoOrden(tareaId) + 1)));
    }

    @Transactional
    public ChecklistItemDto editar(Long uid, Long id, ChecklistReq req) {
        ChecklistItem paso = cargarParaEditar(uid, id);
        if (req.texto() != null) paso.setTexto(validarTexto(req.texto()));
        if (req.hecho() != null) {
            boolean completado = req.hecho() && !paso.isHecho();
            paso.setHecho(req.hecho());
            if (completado) {
                Usuario autor = usuarios.getReferenceById(uid);
                Tarea tarea = paso.getTarea();
                actividad.registrar(tarea.getProyecto(), tarea.getId(), autor, PASO_COMPLETADO,
                        autor.getNombre() + " completó el paso \"" + paso.getTexto() + "\" en \"" + tarea.getTitulo() + "\"");
            }
        }
        return Mapeo.paso(paso);
    }

    @Transactional
    public void eliminar(Long uid, Long id) { pasos.delete(cargarParaEditar(uid, id)); }

    private ChecklistItem cargarParaEditar(Long uid, Long id) {
        Long tareaId = pasos.tareaDe(id);
        if (tareaId == null || tareas.bloquear(tareaId) == null) throw new ReglaNegocioException(NO_ENCONTRADA, "Paso no encontrado");
        // Con la tarea bloqueada, el permiso se evalúa sobre la asignación vigente (no cambia hasta el commit).
        exigirEditor(acceso.cargar(tareaId, uid), uid);
        return pasos.buscarParaEditar(id)
                .orElseThrow(() -> new ReglaNegocioException(NO_ENCONTRADA, "Paso no encontrado"));
    }

    private static void exigirEditor(Tarea tarea, Long uid) {
        if (!tarea.getProyecto().getCreador().getId().equals(uid)
                && (tarea.getAsignado() == null || !tarea.getAsignado().getId().equals(uid)))
            throw new ReglaNegocioException(PROHIBIDO, "Solo el creador del proyecto o el asignado puede modificar el checklist");
    }

    private static String validarTexto(String texto) {
        String limpio = texto == null ? "" : texto.strip();
        if (limpio.isEmpty() || limpio.length() > 255 || limpio.indexOf('\0') >= 0)
            throw new ReglaNegocioException(ENTRADA_INVALIDA, "El paso debe tener entre 1 y 255 caracteres válidos");
        return limpio;
    }
}
