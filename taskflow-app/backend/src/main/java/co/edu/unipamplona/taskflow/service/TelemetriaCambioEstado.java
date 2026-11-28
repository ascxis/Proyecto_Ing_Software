package co.edu.unipamplona.taskflow.service;

import co.edu.unipamplona.taskflow.core.EstadoTarea;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.observation.Observation;
import io.micrometer.observation.ObservationRegistry;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * SW III, guía 09 (responsabilidad única): telemetría del endpoint crítico, extraída de TareaService.
 * Una sola Observation produce el span «taskflow.tarea.cambiar_estado», el Timer del mismo nombre y,
 * con los métodos exito/rechazo, el contador taskflow_cambios_estado y un log JSON sin datos personales
 * (solo ids numéricos y el estado destino; nunca nombres, correos ni títulos — Ley 1581 de 2012).
 * Nombres y etiquetas son los mismos de la guía 13 de SW II: los paneles de Grafana no cambian.
 */
@Component
public class TelemetriaCambioEstado {
    private static final Logger LOG = LoggerFactory.getLogger(TareaService.class);   // mismo logger que antes
    private final ObservationRegistry observaciones;
    private final MeterRegistry metricas;

    public TelemetriaCambioEstado(ObservationRegistry observaciones, MeterRegistry metricas) {
        this.observaciones = observaciones; this.metricas = metricas;
    }

    public <T> T observar(String estado, Supplier<T> operacion) {
        return Observation.createNotStarted("taskflow.tarea.cambiar_estado", observaciones)
                .lowCardinalityKeyValue("estado.destino", estadoConocido(estado))   // etiqueta acotada: nunca texto libre
                .observe(operacion);
    }

    public void exito(Long tareaId, String estado) {
        contar("ok", estado);
        LOG.atInfo().addKeyValue("tareaId", tareaId).addKeyValue("estadoDestino", estadoConocido(estado))
                .addKeyValue("resultado", "ok").log("estado de tarea cambiado");
    }

    public void rechazo(Long tareaId, String estado, String motivo) {
        contar(motivo, estado);
        LOG.atWarn().addKeyValue("tareaId", tareaId).addKeyValue("estadoDestino", estadoConocido(estado))
                .addKeyValue("resultado", motivo).log("cambio de estado rechazado");
    }

    private void contar(String resultado, String estado) {
        metricas.counter("taskflow.cambios.estado", "resultado", resultado, "estado", estadoConocido(estado)).increment();
    }

    static String estadoConocido(String estado) {
        try { return EstadoTarea.valueOf(estado).name(); }
        catch (IllegalArgumentException | NullPointerException e) { return "INVALIDO"; }
    }
}
