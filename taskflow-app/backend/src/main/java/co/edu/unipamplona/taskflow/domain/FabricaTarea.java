package co.edu.unipamplona.taskflow.domain;

import co.edu.unipamplona.taskflow.core.ReglaNegocioException;
import java.time.LocalDate;

/**
 * Factory de dominio (SW III, guía 13): único punto de creación de una Tarea válida.
 * Reúne las reglas de creación que antes vivían repartidas en TareaService:
 *  - Titulo obligatorio, recortado y de máximo 255 caracteres (objeto de valor, guía 08);
 *  - RN-01: si hay asignado, debe ser miembro del proyecto;
 *  - prioridad MEDIA por defecto y estado inicial PENDIENTE.
 * No depende de Spring ni de la base: se prueba en milisegundos (FabricaTareaTest).
 */
public final class FabricaTarea {
    private FabricaTarea() { }

    public static Tarea crear(Proyecto proyecto, String titulo, String descripcion, Prioridad prioridad,
                              LocalDate fechaLimite, Usuario asignado) {
        if (proyecto == null)
            throw new ReglaNegocioException(ReglaNegocioException.Tipo.ENTRADA_INVALIDA, "La tarea debe pertenecer a un proyecto");
        if (asignado != null && !proyecto.incluye(asignado))
            throw new ReglaNegocioException(ReglaNegocioException.Tipo.ENTRADA_INVALIDA, "Solo se puede asignar a un miembro del proyecto (RN-01)");
        return new Tarea(proyecto, titulo, descripcion, prioridad == null ? Prioridad.MEDIA : prioridad, fechaLimite, asignado);
    }
}
