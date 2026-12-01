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

    /** Cambio de regla introducido en ambas versiones (hipotético, solo para el experimento): tope de 3 tareas abiertas. */
    @ParameterizedTest @MethodSource("alternativas")
    void caso4_cambioDeRegla_topeDeTresTareasAbiertas_alCrearYAlReasignar(Supplier<Reasignacion> f) {
        var s = f.get();
        for (int i = 0; i < 3; i++) s.crearTareaAsignada(1, 1, "T" + i, 3);
        long otra = s.crearTareaAsignada(1, 1, "Otra", 2);
        assertEquals(ReglaNegocioException.Tipo.CONFLICTO, error(() -> s.crearTareaAsignada(1, 1, "Cuarta", 3)));
        assertEquals(ReglaNegocioException.Tipo.CONFLICTO, error(() -> s.reasignar(1, otra, 3)));
        s.completar(1);                                         // al completar una, vuelve a haber cupo
        s.reasignar(1, otra, 3);
        assertEquals(3, s.asignadoDe(otra));
    }
}
