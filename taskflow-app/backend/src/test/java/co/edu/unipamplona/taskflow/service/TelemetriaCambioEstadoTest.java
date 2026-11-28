package co.edu.unipamplona.taskflow.service;

import static org.junit.jupiter.api.Assertions.*;

import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import io.micrometer.observation.ObservationRegistry;
import org.junit.jupiter.api.Test;

/** SW III, guía 09: la telemetría se prueba aislada, sin Spring, sin base de datos y sin el caso de uso. */
class TelemetriaCambioEstadoTest {
    private final SimpleMeterRegistry metricas = new SimpleMeterRegistry();
    private final TelemetriaCambioEstado t = new TelemetriaCambioEstado(ObservationRegistry.NOOP, metricas);

    private double contador(String resultado, String estado) {
        var c = metricas.find("taskflow.cambios.estado").tags("resultado", resultado, "estado", estado).counter();
        return c == null ? 0 : c.count();
    }

    @Test void exitoYRechazo_incrementanElContadorConEtiquetasAcotadas() {
        t.exito(1L, "EN_PROCESO");
        t.rechazo(1L, "COMPLETADA", "conflicto");
        assertEquals(1, contador("ok", "EN_PROCESO"));
        assertEquals(1, contador("conflicto", "COMPLETADA"));
    }

    @Test void estadoDesconocidoONulo_seEtiquetaComoINVALIDO_nuncaComoTextoLibre() {
        t.rechazo(1L, "<script>", "entrada_invalida");
        t.rechazo(1L, null, "entrada_invalida");
        assertEquals(2, contador("entrada_invalida", "INVALIDO"));
    }

    @Test void observar_devuelveElResultadoDeLaOperacion() {
        assertEquals("hecho", t.observar("PENDIENTE", () -> "hecho"));
    }
}
