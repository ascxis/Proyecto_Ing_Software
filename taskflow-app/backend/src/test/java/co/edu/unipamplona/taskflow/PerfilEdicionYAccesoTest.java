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
 * TaskFlow Pro (10-dic-2026): perfil propio, cambio de contraseña, edición de proyecto, edición de tarea con versión,
 * marcar todas las notificaciones como leídas y límite de intentos de inicio de sesión.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PerfilEdicionYAccesoTest {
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

    String correoAna;

    @BeforeEach
    void escenario() throws Exception {
        correoAna = "ana-" + UUID.randomUUID() + "@test.co";
        JsonNode n = llamar("POST", "/api/auth/register", null, Map.of("nombre", "Ana", "correo", correoAna, "clave", "secreto1"), 201);
        ana = new Sesion(n.get("token").asText(), n.get("usuario").get("id").asText());
        beto = registrar("Beto");
        proyectoId = llamar("POST", "/api/proyectos", ana,
                Map.of("nombre", "P", "descripcion", "d", "fechaLimite", "2026-12-01", "miembrosIds", List.of(beto.id())), 201).get("id").asText();
        tareaId = llamar("POST", "/api/proyectos/" + proyectoId + "/tareas", ana,
                Map.of("titulo", "Tarea X", "descripcion", "x", "prioridad", "ALTA", "asignadoId", beto.id()), 201).get("id").asText();
    }

    @Test void me_devuelveElCorreoCompletoDelTitular() throws Exception {
        JsonNode yo = llamar("GET", "/api/usuarios/me", ana, null, 200);
        assertEquals(correoAna, yo.get("correo").asText());
        assertEquals(ana.id(), yo.get("id").asText());
    }

    @Test void me_sinToken_401() throws Exception { llamar("GET", "/api/usuarios/me", null, null, 401); }

    @Test void perfil_seActualiza_yValidaLongitudes() throws Exception {
        JsonNode u = llamar("PUT", "/api/usuarios/me", ana, Map.of("nombre", "  Ana María  ", "cargo", "Líder"), 200);
        assertEquals("Ana María", u.get("nombre").asText());
        assertEquals("Líder", u.get("cargo").asText());
        llamar("PUT", "/api/usuarios/me", ana, Map.of("nombre", " ", "cargo", ""), 400);
        llamar("PUT", "/api/usuarios/me", ana, Map.of("nombre", "a".repeat(101), "cargo", ""), 400);
    }

    @Test void clave_exigeLaActual_minimo6_yLuegoSirveParaEntrar() throws Exception {
        assertEquals("La contraseña actual no es correcta",
                llamar("PUT", "/api/usuarios/me/clave", ana, Map.of("actual", "mala", "nueva", "nueva123"), 400).get("error").asText());
        llamar("PUT", "/api/usuarios/me/clave", ana, Map.of("actual", "secreto1", "nueva", "corta"), 400);
        llamar("PUT", "/api/usuarios/me/clave", ana, Map.of("actual", "secreto1", "nueva", "secreto1"), 400);
        llamar("PUT", "/api/usuarios/me/clave", ana, Map.of("actual", "secreto1", "nueva", "nueva123"), 204);
        llamar("POST", "/api/auth/login", null, Map.of("correo", correoAna, "clave", "secreto1"), 401);
        llamar("POST", "/api/auth/login", null, Map.of("correo", correoAna, "clave", "nueva123"), 200);
    }

    @Test void editarProyecto_soloElCreador_yValida() throws Exception {
        JsonNode p = llamar("PUT", "/api/proyectos/" + proyectoId, ana, Map.of("nombre", " Nuevo nombre ", "descripcion", "otra", "fechaLimite", "2027-01-15"), 200);
        assertEquals("Nuevo nombre", p.get("nombre").asText());
        assertEquals("2027-01-15", p.get("fechaLimite").asText());
        assertEquals(2, p.get("miembros").size(), "los miembros no cambian al editar");
        llamar("PUT", "/api/proyectos/" + proyectoId, beto, Map.of("nombre", "No puedo"), 403);
        llamar("PUT", "/api/proyectos/" + proyectoId, ana, Map.of("nombre", "  "), 400);
        llamar("PUT", "/api/proyectos/abc", ana, Map.of("nombre", "x"), 404);
    }

    @Test void editarTarea_conVersionVieja_409_yConLaVigente_200() throws Exception {
        JsonNode t = llamar("PUT", "/api/tareas/" + tareaId, ana, Map.of("titulo", "Primera edición", "version", 0), 200);
        long v = t.get("version").asLong();
        assertEquals(1, v);
        assertEquals("La tarea fue modificada por otra persona; recarga e intenta de nuevo",
                llamar("PUT", "/api/tareas/" + tareaId, ana, Map.of("titulo", "Edición vieja", "version", 0), 409).get("error").asText());
        assertEquals("Segunda edición", llamar("PUT", "/api/tareas/" + tareaId, ana, Map.of("titulo", "Segunda edición", "version", v), 200).get("titulo").asText());
        llamar("PUT", "/api/tareas/" + tareaId, ana, Map.of("titulo", "Sin versión sigue funcionando"), 200);    // compatibilidad
    }

    @Test void leerTodas_marcaTodasLasNotificaciones() throws Exception {
        llamar("POST", "/api/proyectos/" + proyectoId + "/tareas", ana, Map.of("titulo", "Tarea Y", "prioridad", "BAJA", "asignadoId", beto.id()), 201);
        assertEquals(2, llamar("GET", "/api/notificaciones", beto, null, 200).size(), "dos avisos de asignación sin leer");
        llamar("POST", "/api/notificaciones/leer-todas", beto, null, 204);
        for (JsonNode n : llamar("GET", "/api/notificaciones", beto, null, 200)) assertTrue(n.get("leida").asBoolean());
    }

    @Test void login_cincoFallos_bloqueaConElMismoCorreo_429_inclusoConLaClaveCorrecta() throws Exception {
        for (int i = 0; i < 5; i++) llamar("POST", "/api/auth/login", null, Map.of("correo", correoAna, "clave", "mala" + i), 401);
        JsonNode r = llamar("POST", "/api/auth/login", null, Map.of("correo", correoAna.toUpperCase(), "clave", "secreto1"), 429);
        assertTrue(r.get("error").asText().startsWith("Demasiados intentos fallidos"));
    }

    @Test void login_exitoso_reiniciaElContadorDeFallos() throws Exception {
        for (int i = 0; i < 4; i++) llamar("POST", "/api/auth/login", null, Map.of("correo", correoAna, "clave", "mala"), 401);
        llamar("POST", "/api/auth/login", null, Map.of("correo", correoAna, "clave", "secreto1"), 200);
        for (int i = 0; i < 4; i++) llamar("POST", "/api/auth/login", null, Map.of("correo", correoAna, "clave", "mala"), 401);
        llamar("POST", "/api/auth/login", null, Map.of("correo", correoAna, "clave", "secreto1"), 200);
    }

    @Test void asignarConTituloYProyectoDe255_noRevierteLaTarea_yElAvisoSeRecorta() throws Exception {
        String largo = "N".repeat(255);
        String pid = llamar("POST", "/api/proyectos", ana, Map.of("nombre", largo, "miembrosIds", List.of(beto.id())), 201).get("id").asText();
        llamar("POST", "/api/proyectos/" + pid + "/tareas", ana, Map.of("titulo", "T".repeat(255), "asignadoId", beto.id()), 201);
        String aviso = llamar("GET", "/api/notificaciones", beto, null, 200).get(0).get("mensaje").asText();
        assertEquals(525, aviso.length());
        assertTrue(aviso.endsWith("…"));
    }
}
