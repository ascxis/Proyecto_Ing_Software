package co.edu.unipamplona.taskflow.service;

import static org.junit.jupiter.api.Assertions.*;

import co.edu.unipamplona.taskflow.core.ReglaNegocioException;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;

/** Ventana deslizante del límite de intentos, con reloj controlado (sin esperar 15 minutos reales). */
class LimiteIntentosTest {
    private final AtomicReference<Instant> ahora = new AtomicReference<>(Instant.parse("2026-12-10T12:00:00Z"));
    private final LimiteIntentos l = new LimiteIntentos();
    { l.usarReloj(ahora::get); }

    @Test void cincoIntentosPermiten_elSextoBloquea() {
        for (int i = 0; i < 4; i++) l.reservarIntento("a@b.co");
        assertDoesNotThrow(() -> l.reservarIntento("A@B.CO "));          // mismo correo normalizado: 5.º intento
        var e = assertThrows(ReglaNegocioException.class, () -> l.reservarIntento("a@b.co"));
        assertEquals(ReglaNegocioException.Tipo.DEMASIADOS_INTENTOS, e.tipo());
    }

    @Test void elBloqueoCaducaCuandoElIntentoMasAntiguoSaleDeLaVentana() {
        for (int i = 0; i < 5; i++) l.reservarIntento("a@b.co");
        ahora.set(ahora.get().plus(Duration.ofMinutes(15)).plusSeconds(1));
        assertDoesNotThrow(() -> l.reservarIntento("a@b.co"));
    }

    @Test void limpiarReiniciaElContador_yOtrosCorreosNoSeAfectan() {
        for (int i = 0; i < 5; i++) l.reservarIntento("a@b.co");
        assertDoesNotThrow(() -> l.reservarIntento("otro@b.co"));
        l.limpiar("a@b.co");
        assertDoesNotThrow(() -> l.reservarIntento("a@b.co"));
    }

    @Test void peticionesSimultaneasNoSuperanElMaximo() throws Exception {
        AtomicInteger permitidos = new AtomicInteger();
        try (ExecutorService ex = Executors.newFixedThreadPool(16)) {
            for (int i = 0; i < 50; i++) ex.submit(() -> { try { l.reservarIntento("a@b.co"); permitidos.incrementAndGet(); } catch (ReglaNegocioException ignorada) { } });
        }
        assertEquals(LimiteIntentos.MAXIMO, permitidos.get());
    }

    @Test void lasEntradasVencidasSePodan() {
        for (int i = 0; i < LimiteIntentos.PODAR_DESDE; i++) l.reservarIntento("u" + i + "@b.co");
        ahora.set(ahora.get().plus(Duration.ofMinutes(16)));
        l.reservarIntento("nuevo@b.co");
        assertEquals(1, l.entradas());
    }
}
