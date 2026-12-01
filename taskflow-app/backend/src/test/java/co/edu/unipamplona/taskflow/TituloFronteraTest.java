package co.edu.unipamplona.taskflow;

import static org.junit.jupiter.api.Assertions.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/**
 * SW III, guía 08: frontera del objeto de valor Titulo a través de la API (columna titulo = 255 caracteres).
 * 255 caracteres se aceptan; 256 deben rechazarse con 400 y sin persistir nada.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class TituloFronteraTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    record Sesion(String token, String id) { }
    Sesion ana, beto;
    String proyectoId, tareaId;

    JsonNode llamar(String metodo, String url, Sesion s, Object cuerpo, int esperado) throws Exception {
        MockHttpServletRequestBuilder b = request(org.springframework.http.HttpMethod.valueOf(metodo), url).contentType(MediaType.APPLICATION_JSON);
        if (s != null) b.header("Authorization", "Bearer " + s.token());
        if (cuerpo != null) b.content(json.writeValueAsString(cuerpo));
        var res = mvc.perform(b).andReturn().getResponse();
        String texto = res.getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        assertEquals(esperado, res.getStatus(), metodo + " " + url + " -> " + texto);
        return json.readTree(texto.isEmpty() ? "{}" : texto);
    }

    Sesion registrar(String nombre) throws Exception {
        JsonNode n = llamar("POST", "/api/auth/register", null,
                Map.of("nombre", nombre, "correo", nombre.toLowerCase() + "-" + UUID.randomUUID() + "@test.co", "clave", "secreto1"), 201);
        return new Sesion(n.get("token").asText(), n.get("usuario").get("id").asText());
    }

    @BeforeEach
    void escenario() throws Exception {
        ana = registrar("Ana"); beto = registrar("Beto");
        proyectoId = llamar("POST", "/api/proyectos", ana,
                Map.of("nombre", "P", "descripcion", "d", "fechaLimite", "2026-12-01", "miembrosIds", List.of(beto.id())), 201).get("id").asText();
    }

    private Map<String, Object> tarea(String titulo) {
        return Map.of("titulo", titulo, "descripcion", "x", "prioridad", "MEDIA", "asignadoId", beto.id());
    }

    @Test void titulo_de255Caracteres_seAcepta() throws Exception {
        String t = "a".repeat(255);
        assertEquals(t, llamar("POST", "/api/proyectos/" + proyectoId + "/tareas", ana, tarea(t), 201).get("titulo").asText());
    }

    @Test void titulo_de256Caracteres_esRechazadoCon400_ySinPersistir() throws Exception {
        llamar("POST", "/api/proyectos/" + proyectoId + "/tareas", ana, tarea("a".repeat(256)), 400);
        assertEquals(0, llamar("GET", "/api/tareas", beto, null, 200).size());
    }

    @Test void titulo_conEspaciosAlrededor_seGuardaRecortado() throws Exception {
        assertEquals("Diseñar login", llamar("POST", "/api/proyectos/" + proyectoId + "/tareas", ana, tarea("  Diseñar login  "), 201).get("titulo").asText());
    }
}
