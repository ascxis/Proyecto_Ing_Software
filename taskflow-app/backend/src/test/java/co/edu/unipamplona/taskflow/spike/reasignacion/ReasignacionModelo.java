package co.edu.unipamplona.taskflow.spike.reasignacion;

import static co.edu.unipamplona.taskflow.core.ReglaNegocioException.Tipo.*;

import java.util.*;

/** Domain Model: las reglas viven en los objetos que tienen los datos para aplicarlas (Proyecto y Tarea). */
public class ReasignacionModelo implements Reasignacion {
    static final class ProyectoM {
        final long creadorId;
        final Set<Long> miembros;
        ProyectoM(long creadorId, Set<Long> miembros) { this.creadorId = creadorId; this.miembros = miembros; }
        void exigirCreador(long uid, String accion) {
            if (creadorId != uid) throw Reasignacion.error(PROHIBIDO, "Solo el creador del proyecto puede " + accion + " tareas");
        }
        final List<TareaM> tareas = new ArrayList<>();
        void exigirMiembro(long uid) {
            if (!miembros.contains(uid)) throw Reasignacion.error(ENTRADA_INVALIDA, "Solo se puede asignar a un miembro del proyecto (RN-01)");
            if (tareas.stream().filter(t -> t.asignadoId == uid && !t.completada).count() >= 3)
                throw Reasignacion.error(CONFLICTO, "La persona ya tiene 3 tareas abiertas");
        }
        TareaM crearTarea(long uid, long id, String titulo, long asignadoId) {
            exigirCreador(uid, "crear");
            exigirMiembro(asignadoId);
            TareaM t = new TareaM(id, this, titulo, asignadoId);
            tareas.add(t);
            return t;
        }
    }

    static final class TareaM {
        final long id;
        final ProyectoM proyecto;
        final String titulo;
        long asignadoId;
        boolean completada;
        TareaM(long id, ProyectoM proyecto, String titulo, long asignadoId) {
            this.id = id; this.proyecto = proyecto; this.titulo = titulo; this.asignadoId = asignadoId;
        }
        /** Devuelve true si cambió el asignado (para avisar). */
        boolean reasignar(long uid, long nuevo) {
            proyecto.exigirCreador(uid, "editar");
            proyecto.exigirMiembro(nuevo);
            if (asignadoId == nuevo) return false;
            asignadoId = nuevo;
            return true;
        }
    }

    final Map<Long, ProyectoM> proyectos = new HashMap<>();
    final Map<Long, TareaM> tareas = new HashMap<>();
    final List<String> avisos = new ArrayList<>();
    long siguienteId = 1;

    public ReasignacionModelo() {
        Map<Long, Long> c = new HashMap<>();
        Map<Long, Set<Long>> m = new HashMap<>();
        Reasignacion.sembrar(c, m);
        c.forEach((pid, creador) -> proyectos.put(pid, new ProyectoM(creador, m.get(pid))));
    }

    public long crearTareaAsignada(long uid, long pid, String titulo, long asignadoId) {
        TareaM t = proyectos.get(pid).crearTarea(uid, siguienteId++, titulo, asignadoId);
        tareas.put(t.id, t);
        avisos.add(asignadoId + ":Se te asignó la tarea \"" + titulo + "\"");
        return t.id;
    }

    public void reasignar(long uid, long tid, long nuevo) {
        if (tareas.get(tid).reasignar(uid, nuevo)) avisos.add(nuevo + ":Se te asignó una tarea");
    }

    public long asignadoDe(long tid) { return tareas.get(tid).asignadoId; }
    public void completar(long tid) { tareas.get(tid).completada = true; }
    public List<String> avisos() { return avisos; }
}
