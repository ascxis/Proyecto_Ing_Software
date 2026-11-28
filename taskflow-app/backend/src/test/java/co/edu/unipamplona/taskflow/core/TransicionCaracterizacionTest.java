package co.edu.unipamplona.taskflow.core;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

/**
 * SW III, guía 03: pruebas de caracterización escritas ANTES de introducir Strategy.
 * Fijan el comportamiento vigente de RN-09 (transiciones libres) para que el refactor no lo altere.
 */
class TransicionCaracterizacionTest {
    private static CambiarEstadoTareaTest.TareasMem tareas() { return new CambiarEstadoTareaTest.TareasMem(); }

    @Test void caracterizacion_saltoDirectoDePendienteACompletada_estaPermitido() {
        var t = tareas();
        var r = new CambiarEstadoTarea(t, new CambiarEstadoTareaTest.NotifMem()).ejecutar(2, 1, "COMPLETADA", 0L);
        assertEquals(EstadoTarea.COMPLETADA, r.estado());
        assertEquals(1, r.version());
    }

    @Test void caracterizacion_reabrirUnaTareaCompletada_estaPermitido() {
        var t = tareas();
        var c = new CambiarEstadoTarea(t, new CambiarEstadoTareaTest.NotifMem());
        c.ejecutar(2, 1, "COMPLETADA", 0L);
        var r = c.ejecutar(2, 1, "PENDIENTE", 1L);
        assertEquals(EstadoTarea.PENDIENTE, r.estado());
        assertEquals(2, t.guardados);
    }
}
