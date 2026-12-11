package co.edu.unipamplona.taskflow.service;

import static org.junit.jupiter.api.Assertions.*;

import co.edu.unipamplona.taskflow.dto.Dto.AdjuntoDto;
import org.junit.jupiter.api.Test;

/** El record Descarga compara el contenido del arreglo, no su referencia (Sonar S6218). */
class DescargaTest {
    private final AdjuntoDto meta = new AdjuntoDto("1", "2", "a.png", "image/png", 3, "4", "Ana", 0L);

    @Test void dosDescargasConLosMismosBytesSonIguales() {
        var a = new AdjuntoService.Descarga(meta, new byte[] {1, 2, 3});
        var b = new AdjuntoService.Descarga(meta, new byte[] {1, 2, 3});
        assertEquals(a, b);
        assertEquals(a.hashCode(), b.hashCode());
        assertNotEquals(a, new AdjuntoService.Descarga(meta, new byte[] {9}));
        assertNotEquals(a, "otra cosa");
    }

    @Test void toStringMuestraElTamanoYNoLosBytes() {
        assertTrue(new AdjuntoService.Descarga(meta, new byte[] {1, 2, 3}).toString().endsWith("contenido=3 bytes]"));
        assertTrue(new AdjuntoService.Descarga(meta, null).toString().contains("contenido=0 bytes"));
    }
}
