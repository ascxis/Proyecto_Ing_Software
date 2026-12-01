package co.edu.unipamplona.taskflow.core;

import java.util.*;

/** Doble en memoria de TareaPuerto para pruebas del núcleo. Debe cumplir TareaPuertoContrato igual que el adaptador JPA. */
public class TareaPuertoEnMemoria implements TareaPuerto {
    private final Map<Long, TareaVista> tareas = new HashMap<>();
    private final Map<Long, Set<Long>> miembros = new HashMap<>();

    public void agregar(TareaVista t, Long... miembrosDelProyecto) { tareas.put(t.id(), t); miembros.put(t.id(), Set.of(miembrosDelProyecto)); }

    @Override public Optional<TareaVista> buscarVisiblePara(long tareaId, long usuarioId) {
        return Optional.ofNullable(tareas.get(tareaId)).filter(t -> miembros.get(tareaId).contains(usuarioId));
    }

    @Override public TareaVista guardarEstado(long tareaId, EstadoTarea nuevo) {
        TareaVista t = tareas.get(tareaId);
        if (t == null) throw new NoSuchElementException("Tarea " + tareaId);
        TareaVista n = new TareaVista(t.id(), t.titulo(), t.asignadoId(), t.asignadoNombre(), t.creadorProyectoId(), nuevo, t.version() + 1);
        tareas.put(tareaId, n);
        return n;
    }
}
