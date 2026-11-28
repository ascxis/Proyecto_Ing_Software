package co.edu.unipamplona.taskflow.spike.reasignacion;

import static org.junit.jupiter.api.Assertions.*;

import co.edu.unipamplona.taskflow.core.ReglaNegocioException;
import java.util.function.Supplier;
import java.util.stream.Stream;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

/** Los mismos casos, con el mismo estado inicial y el mismo resultado esperado, para ambas alternativas (SW III, guía 12). */
class ReasignacionEquivalenciaTest {
    static Stream<Supplier<Reasignacion>> alternativas() {
        return Stream.of(ReasignacionScript::new, ReasignacionModelo::new);
    }

    private static ReglaNegocioException.Tipo error(Runnable r) {
        try { r.run(); return null; } catch (ReglaNegocioException e) { return e.tipo(); }
    }

    @ParameterizedTest @MethodSource("alternativas")
    void caso1_elCreadorReasignaAUnMiembro_yAvisaAlNuevo(Supplier<Reasignacion> f) {
        var s = f.get(); long t = s.crearTareaAsignada(1, 1, "Tarea X", 2);
        s.reasignar(1, t, 3);
        assertEquals(3, s.asignadoDe(t));
        assertEquals("3:Se te asignó una tarea", s.avisos().get(s.avisos().size() - 1));
    }

    @ParameterizedTest @MethodSource("alternativas")
    void caso2_reasignarAUnNoMiembro_seRechaza_RN01_sinCambios(Supplier<Reasignacion> f) {
        var s = f.get(); long t = s.crearTareaAsignada(1, 1, "Tarea X", 2);
        assertEquals(ReglaNegocioException.Tipo.ENTRADA_INVALIDA, error(() -> s.reasignar(1, t, 9)));
        assertEquals(2, s.asignadoDe(t));
        assertEquals(1, s.avisos().size());
    }

    @ParameterizedTest @MethodSource("alternativas")
    void caso3_unMiembroQueNoEsCreador_noPuedeReasignar(Supplier<Reasignacion> f) {
        var s = f.get(); long t = s.crearTareaAsignada(1, 1, "Tarea X", 2);
        assertEquals(ReglaNegocioException.Tipo.PROHIBIDO, error(() -> s.reasignar(2, t, 3)));
        assertEquals(2, s.asignadoDe(t));
    }
}
