package co.edu.unipamplona.taskflow.spike.reasignacion;

import co.edu.unipamplona.taskflow.core.ReglaNegocioException;
import java.util.*;

/**
 * SW III, guía 12 (spike acotado, solo en pruebas): el mismo flujo «crear tarea asignada» y «reasignar tarea»
 * implementado como Transaction Script y como Domain Model, para compararlos con las mismas pruebas.
 * Reglas reales de TaskFlow: RN-01 (solo se asigna a miembros del proyecto) y «solo el creador edita tareas».
 */
public interface Reasignacion {
    long crearTareaAsignada(long usuarioId, long proyectoId, String titulo, long asignadoId);
    void reasignar(long usuarioId, long tareaId, long nuevoAsignadoId);
    long asignadoDe(long tareaId);
    void completar(long tareaId);
    List<String> avisos();

    /** Datos de partida comunes: proyecto 1 creado por el usuario 1 con miembros {1, 2, 3}; el usuario 9 es ajeno. */
    static void sembrar(Map<Long, Long> creadores, Map<Long, Set<Long>> miembros) {
        creadores.put(1L, 1L);
        miembros.put(1L, new HashSet<>(Set.of(1L, 2L, 3L)));
    }

    static ReglaNegocioException error(ReglaNegocioException.Tipo t, String m) { return new ReglaNegocioException(t, m); }
}
