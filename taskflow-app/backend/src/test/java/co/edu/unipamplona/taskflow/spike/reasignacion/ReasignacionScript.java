package co.edu.unipamplona.taskflow.spike.reasignacion;

import static co.edu.unipamplona.taskflow.core.ReglaNegocioException.Tipo.*;

import java.util.*;

/** Transaction Script: cada operación es un procedimiento que lee las «tablas», valida y escribe. */
public class ReasignacionScript implements Reasignacion {
    final Map<Long, Long> creadorDeProyecto = new HashMap<>();
    final Map<Long, Set<Long>> miembrosDeProyecto = new HashMap<>();
    final Map<Long, long[]> tareas = new HashMap<>();          // id -> {proyectoId, asignadoId, completada(0/1)}
    final List<String> avisos = new ArrayList<>();
    long siguienteId = 1;

    public ReasignacionScript() { Reasignacion.sembrar(creadorDeProyecto, miembrosDeProyecto); }

    public long crearTareaAsignada(long uid, long pid, String titulo, long asignadoId) {
        if (creadorDeProyecto.get(pid) != uid) throw Reasignacion.error(PROHIBIDO, "Solo el creador del proyecto puede crear tareas");
        if (!miembrosDeProyecto.get(pid).contains(asignadoId)) throw Reasignacion.error(ENTRADA_INVALIDA, "Solo se puede asignar a un miembro del proyecto (RN-01)");
        long abiertas = tareas.values().stream().filter(x -> x[1] == asignadoId && x[2] == 0).count();
        if (abiertas >= 3) throw Reasignacion.error(CONFLICTO, "La persona ya tiene 3 tareas abiertas");
        long id = siguienteId++;
        tareas.put(id, new long[] { pid, asignadoId, 0 });
        avisos.add(asignadoId + ":Se te asignó la tarea \"" + titulo + "\"");
        return id;
    }

    public void reasignar(long uid, long tid, long nuevo) {
        long[] t = tareas.get(tid);
        if (creadorDeProyecto.get(t[0]) != uid) throw Reasignacion.error(PROHIBIDO, "Solo el creador del proyecto puede editar tareas");
        if (!miembrosDeProyecto.get(t[0]).contains(nuevo)) throw Reasignacion.error(ENTRADA_INVALIDA, "Solo se puede asignar a un miembro del proyecto (RN-01)");
        if (t[1] == nuevo) return;
        long abiertas = tareas.values().stream().filter(x -> x[1] == nuevo && x[2] == 0).count();
        if (abiertas >= 3) throw Reasignacion.error(CONFLICTO, "La persona ya tiene 3 tareas abiertas");
        t[1] = nuevo;
        avisos.add(nuevo + ":Se te asignó una tarea");
    }

    public long asignadoDe(long tid) { return tareas.get(tid)[1]; }
    public void completar(long tid) { tareas.get(tid)[2] = 1; }
    public List<String> avisos() { return avisos; }
}
