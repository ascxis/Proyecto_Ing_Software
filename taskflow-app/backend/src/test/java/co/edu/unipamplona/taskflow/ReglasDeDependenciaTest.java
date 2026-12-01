package co.edu.unipamplona.taskflow;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.io.IOException;
import java.nio.file.*;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

/**
 * SW III, guías 05 y 07: reglas de dependencia entre capas, comprobadas leyendo los import del código fuente.
 * R1: el núcleo (core) no importa Spring, JPA ni otros paquetes de la aplicación.
 * R2: la capa de aplicación (service) no importa la capa web (presentación): no conoce HTTP.
 * R3: el dominio (domain) no importa service, web ni adapter.
 */
class ReglasDeDependenciaTest {
    private static final Path RAIZ = Path.of("src/main/java/co/edu/unipamplona/taskflow");

    private static List<String> violaciones(String paquete, String... prohibidos) throws IOException {
        try (Stream<Path> archivos = Files.walk(RAIZ.resolve(paquete))) {
            return archivos.filter(p -> p.toString().endsWith(".java")).flatMap(p -> {
                try {
                    return Files.readAllLines(p).stream().filter(l -> l.startsWith("import "))
                            .filter(l -> Stream.of(prohibidos).anyMatch(l::contains))
                            .map(l -> RAIZ.relativize(p) + " -> " + l.trim());
                } catch (IOException e) { throw new RuntimeException(e); }
            }).toList();
        }
    }

    @Test void R1_nucleoSinFrameworkNiOtrasCapas() throws IOException {
        assertEquals(List.of(), violaciones("core", "org.springframework", "jakarta.", ".taskflow.service", ".taskflow.web", ".taskflow.domain", ".taskflow.adapter", ".taskflow.repo"));
    }

    @Test void R2_aplicacionNoConoceLaCapaWeb() throws IOException {
        assertEquals(List.of(), violaciones("service", ".taskflow.web", "org.springframework.http"));
    }

    @Test void R3_dominioNoConoceCapasSuperiores() throws IOException {
        assertEquals(List.of(), violaciones("domain", ".taskflow.service", ".taskflow.web", ".taskflow.adapter"));
    }
}
