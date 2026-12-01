package co.edu.unipamplona.taskflow.core;

import static org.junit.jupiter.api.Assertions.*;

import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * SW III, guía 09 (sustitución de Liskov): contrato de NotificadorPuerto que toda implementación debe cumplir.
 * Precondición: mensaje no vacío. Poscondiciones: (a) destinatario existente → queda exactamente un aviso con ese texto;
 * (b) destinatario inexistente → no se lanza excepción y no queda aviso (el caso de uso no debe fallar por el aviso).
 */
public abstract class NotificadorPuertoContrato {
    protected abstract NotificadorPuerto notificador();
    protected abstract long destinatarioExistente();
    protected abstract long destinatarioInexistente();
    protected abstract List<String> avisosDe(long destinatarioId);

    @Test void P1_destinatarioExistente_recibeExactamenteUnAvisoConElTexto() {
        long d = destinatarioExistente();
        notificador().avisar(d, "Beto cambió \"Tarea X\" a en proceso");
        assertEquals(List.of("Beto cambió \"Tarea X\" a en proceso"), avisosDe(d));
    }

    @Test void P2_destinatarioInexistente_noLanzaExcepcion_niDejaAviso() {
        long d = destinatarioInexistente();
        assertDoesNotThrow(() -> notificador().avisar(d, "mensaje"));
        assertEquals(List.of(), avisosDe(d));
    }
}
