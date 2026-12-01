package co.edu.unipamplona.taskflow.domain;

import static org.junit.jupiter.api.Assertions.*;

import co.edu.unipamplona.taskflow.core.ReglaNegocioException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * SW III, guía 13: casos de frontera y de construcción inválida de la fábrica, con el dominio aislado
 * (sin Spring, sin base de datos y sin interfaz: objetos en memoria aún no guardados).
 */
class FabricaTareaTest {
    Usuario ana, beto, ciro;
    Proyecto proyecto;

    @BeforeEach void escenario() {
        ana = new Usuario("Ana", "ana@test.co", "x", "");
        beto = new Usuario("Beto", "beto@test.co", "x", "");
        ciro = new Usuario("Ciro", "ciro@test.co", "x", "");
        proyecto = new Proyecto("P", "d", null, ana);
        proyecto.agregarMiembro(ana, RolProyecto.CREADOR);
        proyecto.agregarMiembro(beto, RolProyecto.MIEMBRO);
    }

    private static ReglaNegocioException.Tipo error(Runnable r) {
        try { r.run(); return null; } catch (ReglaNegocioException e) { return e.tipo(); }
    }

    @Test void creacionValida_sinAsignado_quedaPendienteConPrioridadMediaPorDefecto() {
        Tarea t = FabricaTarea.crear(proyecto, "  Diseñar login ", null, null, null, null);
        assertEquals(Estado.PENDIENTE, t.getEstado());
        assertEquals(Prioridad.MEDIA, t.getPrioridad());
        assertEquals("Diseñar login", t.getTitulo());
        assertNull(t.getAsignado());
    }

    @Test void creacionValida_asignadaAUnMiembro() {
        assertSame(beto, FabricaTarea.crear(proyecto, "T", null, Prioridad.ALTA, null, beto).getAsignado());
    }

    @Test void construccionInvalida_asignadoNoMiembro_RN01() {
        assertEquals(ReglaNegocioException.Tipo.ENTRADA_INVALIDA, error(() -> FabricaTarea.crear(proyecto, "T", null, null, null, ciro)));
    }

    @Test void construccionInvalida_sinProyecto_oTituloEnBlanco() {
        assertEquals(ReglaNegocioException.Tipo.ENTRADA_INVALIDA, error(() -> FabricaTarea.crear(null, "T", null, null, null, null)));
        assertEquals(ReglaNegocioException.Tipo.ENTRADA_INVALIDA, error(() -> FabricaTarea.crear(proyecto, "   ", null, null, null, beto)));
    }

    @Test void frontera_titulo255Valido_256Invalido() {
        assertEquals(255, FabricaTarea.crear(proyecto, "a".repeat(255), null, null, null, null).getTitulo().length());
        assertEquals(ReglaNegocioException.Tipo.ENTRADA_INVALIDA, error(() -> FabricaTarea.crear(proyecto, "a".repeat(256), null, null, null, null)));
    }
}
