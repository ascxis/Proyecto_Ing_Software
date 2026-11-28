package co.edu.unipamplona.taskflow.domain;

import co.edu.unipamplona.taskflow.core.ReglaNegocioException;

/**
 * Objeto de valor (SW III, guía 08): título de una tarea. Se compara por su valor y es inmutable.
 * Invariantes: no es nulo ni está en blanco, se guarda sin espacios alrededor y tiene a lo sumo 255 caracteres
 * (el tamaño de la columna tareas.titulo). Antes, 256 caracteres llegaban a la base y producían un 500.
 */
public record Titulo(String valor) {
    public static final int MAXIMO = 255;

    public Titulo {
        if (valor == null || valor.isBlank())
            throw new ReglaNegocioException(ReglaNegocioException.Tipo.ENTRADA_INVALIDA, "El título es obligatorio");
        valor = valor.strip();
        if (valor.length() > MAXIMO)
            throw new ReglaNegocioException(ReglaNegocioException.Tipo.ENTRADA_INVALIDA, "El título admite como máximo " + MAXIMO + " caracteres");
    }
}
