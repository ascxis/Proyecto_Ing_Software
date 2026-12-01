package co.edu.unipamplona.taskflow.core;

class TareaPuertoEnMemoriaContratoTest extends TareaPuertoContrato {
    @Override protected Escenario escenario() {
        var p = new TareaPuertoEnMemoria();
        p.agregar(new TareaVista(7, "Tarea X", 2L, "Beto", 1L, EstadoTarea.PENDIENTE, 0), 1L, 2L);
        return new Escenario(p, 7, 2, 99);
    }
}
