package co.edu.unipamplona.taskflow.service;

import static org.junit.jupiter.api.Assertions.*;

import co.edu.unipamplona.taskflow.core.ReglaNegocioException;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;

/** Ventana deslizante del límite de intentos, con reloj controlado (sin esperar 15 minutos reales). */
class LimiteIntentosTest {
    private final AtomicReference<Instant> ahora = new AtomicReference<>(Instant.parse("2026-12-10T12:00:00Z"));
    private final LimiteIntentos l = new LimiteIntentos();
    { l.usarReloj(ahora::get); }

    @Test void cuatroFallosPermiten_elQuintoBloquea() {
        for (int i = 0; i < 4; i++) l.registrarFallo("a@b.co");
        assertDoesNotThrow(() -> l.exigirPermitido("a@b.co"));
        l.registrarFallo("A@B.CO ");                                  // mismo correo normalizado
        var e = assertThrows(ReglaNegocioException.class, () -> l.exigirPermitido("a@b.co"));
        assertEquals(ReglaNegocioException.Tipo.DEMASIADOS_INTENTOS, e.tipo());
    }

    @Test void elBloqueoCaducaCuandoElFalloMasAntiguoSaleDeLaVentana() {
        for (int i = 0; i < 5; i++) l.registrarFallo("a@b.co");
        ahora.set(ahora.get().plus(Duration.ofMinutes(15)).plusSeconds(1));
        assertDoesNotThrow(() -> l.exigirPermitido("a@b.co"));
    }

    @Test void limpiarReiniciaElContador_yOtrosCorreosNoSeAfectan() {
        for (int i = 0; i < 5; i++) l.registrarFallo("a@b.co");
        assertDoesNotThrow(() -> l.exigirPermitido("otro@b.co"));
        l.limpiar("a@b.co");
        assertDoesNotThrow(() -> l.exigirPermitido("a@b.co"));
    }
}
