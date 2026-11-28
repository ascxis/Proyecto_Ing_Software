package co.edu.unipamplona.taskflow.core;

/**
 * Strategy (SW III, guía 03): decide si una tarea puede pasar de un estado a otro.
 * El caso de uso solo conoce este contrato; la variante concreta se elige al componer el núcleo.
 */
public interface PoliticaTransicion {
    boolean permite(EstadoTarea desde, EstadoTarea hacia);

    /** RN-09 vigente: las transiciones entre los tres estados son libres. Es la política por defecto. */
    PoliticaTransicion LIBRE = (desde, hacia) -> true;

    /**
     * Variante secuencial (no activada en producción): solo se avanza o retrocede un paso
     * (PENDIENTE ↔ EN_PROCESO ↔ COMPLETADA); el salto directo PENDIENTE ↔ COMPLETADA se rechaza.
     */
    PoliticaTransicion SECUENCIAL = (desde, hacia) -> Math.abs(desde.ordinal() - hacia.ordinal()) <= 1;
}
