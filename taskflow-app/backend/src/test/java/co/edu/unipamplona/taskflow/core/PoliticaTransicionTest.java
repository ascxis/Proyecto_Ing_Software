package co.edu.unipamplona.taskflow.core;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

/** SW III, guía 03: la variante nueva se integra sin cambiar a los consumidores del caso de uso. */
class PoliticaTransicionTest {
    @Test void variante_secuencial_rechazaElSaltoPendienteACompletada_sinGuardar() {
        var t = new CambiarEstadoTareaTest.TareasMem(); var n = new CambiarEstadoTareaTest.NotifMem();
        var c = new CambiarEstadoTarea(t, n, PoliticaTransicion.SECUENCIAL);
        var e = assertThrows(ReglaNegocioException.class, () -> c.ejecutar(2, 1, "COMPLETADA", 0L));
        assertEquals(ReglaNegocioException.Tipo.ENTRADA_INVALIDA, e.tipo());
        assertEquals(0, t.guardados); assertTrue(n.enviados.isEmpty());
    }

    @Test void variante_secuencial_permiteAvanzarPasoAPaso() {
        var t = new CambiarEstadoTareaTest.TareasMem();
        var c = new CambiarEstadoTarea(t, new CambiarEstadoTareaTest.NotifMem(), PoliticaTransicion.SECUENCIAL);
        c.ejecutar(2, 1, "EN_PROCESO", 0L);
        assertEquals(EstadoTarea.COMPLETADA, c.ejecutar(2, 1, "COMPLETADA", 1L).estado());
    }

    @Test void politicaLibre_esLaDeProduccion_yPermiteTodo() {
        for (EstadoTarea a : EstadoTarea.values()) for (EstadoTarea b : EstadoTarea.values())
            assertTrue(PoliticaTransicion.LIBRE.permite(a, b));
    }
}
