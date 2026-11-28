package co.edu.unipamplona.taskflow.core;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

/**
 * SW III, guía 07: contrato del puerto TareaPuerto. Las MISMAS cláusulas se ejecutan contra cada implementación
 * (doble en memoria y adaptador JPA). Si una implementación no las cumple, sustituirla rompería el caso de uso.
 */
public abstract class TareaPuertoContrato {
    /** Tarea recién creada en estado PENDIENTE, un miembro de su proyecto y un usuario ajeno al proyecto. */
    public record Escenario(TareaPuerto puerto, long tareaId, long miembroId, long ajenoId) { }

    protected abstract Escenario escenario();

    @Test void C1_unMiembroVeLaTareaPendienteConSuVersion() {
        var e = escenario();
        var t = e.puerto().buscarVisiblePara(e.tareaId(), e.miembroId()).orElseThrow();
        assertEquals(e.tareaId(), t.id());
        assertEquals(EstadoTarea.PENDIENTE, t.estado());
        assertEquals(0, t.version());
    }

    @Test void C2_unUsuarioAjenoNoVeLaTarea_niSabeQueExiste() {
        var e = escenario();
        assertTrue(e.puerto().buscarVisiblePara(e.tareaId(), e.ajenoId()).isEmpty());
    }

    @Test void C3_unaTareaInexistenteNoSeEncuentra() {
        var e = escenario();
        assertTrue(e.puerto().buscarVisiblePara(e.tareaId() + 100_000, e.miembroId()).isEmpty());
    }

    @Test void C4_guardarEstadoPersisteElCambioEIncrementaLaVersionEnUno() {
        var e = escenario();
        var guardada = e.puerto().guardarEstado(e.tareaId(), EstadoTarea.EN_PROCESO);
        assertEquals(EstadoTarea.EN_PROCESO, guardada.estado());
        assertEquals(1, guardada.version());
        var leida = e.puerto().buscarVisiblePara(e.tareaId(), e.miembroId()).orElseThrow();
        assertEquals(EstadoTarea.EN_PROCESO, leida.estado());
        assertEquals(1, leida.version());
    }
}
