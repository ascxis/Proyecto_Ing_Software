package co.edu.unipamplona.taskflow.domain;

import static org.junit.jupiter.api.Assertions.*;

import co.edu.unipamplona.taskflow.core.ReglaNegocioException;
import org.junit.jupiter.api.Test;

/** SW III, guía 08: invariantes de la entidad Tarea y del objeto de valor Titulo, sin Spring ni base de datos. */
class TituloYTareaTest {
    private static Tarea tarea() {
        Usuario ana = new Usuario("Ana", "ana@test.co", "x", "");
        return new Tarea(new Proyecto("P", "d", null, ana), "Diseñar login", "x", Prioridad.MEDIA, null, ana);
    }

    @Test void transicionAceptada_pendienteAEnProceso() {
        Tarea t = tarea();
        t.cambiarEstado(Estado.EN_PROCESO);
        assertEquals(Estado.EN_PROCESO, t.getEstado());
    }

    @Test void transicionInvalida_estadoNulo_seRechaza_yElEstadoNoCambia() {
        Tarea t = tarea();
        assertThrows(NullPointerException.class, () -> t.cambiarEstado(null));
        assertEquals(Estado.PENDIENTE, t.getEstado());
    }

    @Test void frontera_titulo255SeAcepta_256SeRechaza() {
        assertEquals(255, new Titulo("a".repeat(255)).valor().length());
        var e = assertThrows(ReglaNegocioException.class, () -> new Titulo("a".repeat(256)));
        assertEquals(ReglaNegocioException.Tipo.ENTRADA_INVALIDA, e.tipo());
    }

    @Test void frontera_255CaracteresMasEspaciosAlrededor_seAceptaRecortado() {
        assertEquals(255, new Titulo("  " + "a".repeat(255) + "  ").valor().length());
    }

    @Test void objetoDeValor_seComparaPorValor() {
        assertEquals(new Titulo("Diseñar login"), new Titulo("  Diseñar login "));
    }

    @Test void tituloEnBlanco_seRechaza_alCrearYAlEditar() {
        assertThrows(ReglaNegocioException.class, () -> new Titulo("   "));
        Tarea t = tarea();
        assertThrows(ReglaNegocioException.class, () -> t.actualizar("  ", null, null, null));
        assertEquals("Diseñar login", t.getTitulo());
    }
}
