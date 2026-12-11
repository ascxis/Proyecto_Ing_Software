package co.edu.unipamplona.taskflow;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import co.edu.unipamplona.taskflow.repo.AdjuntoDatosRepository;
import co.edu.unipamplona.taskflow.repo.AdjuntoRepository;
import co.edu.unipamplona.taskflow.repo.ComentarioRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ColaboracionTest {
    private static final byte[] PNG = { (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A };

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired ComentarioRepository comentarios;
    @Autowired AdjuntoRepository adjuntos;
    @Autowired AdjuntoDatosRepository datos;
    @Autowired JdbcTemplate jdbc;

    record Sesion(String token, String id) { }
    Sesion ana, beto, carla, externo;
    String proyecto, tarea, urlComentarios, urlAdjuntos;

    JsonNode llamar(HttpMethod metodo, String url, Sesion s, Object cuerpo, int esperado) throws Exception {
        var solicitud = request(metodo, url).contentType(MediaType.APPLICATION_JSON);
        if (cuerpo != null) solicitud.content(json.writeValueAsString(cuerpo));
        return respuesta(enviar(s, solicitud), esperado);
    }

    ResultActions enviar(Sesion s, MockHttpServletRequestBuilder solicitud) throws Exception {
        if (s != null) solicitud.header(HttpHeaders.AUTHORIZATION, "Bearer " + s.token());
        return mvc.perform(solicitud);
    }

    JsonNode respuesta(ResultActions accion, int esperado) throws Exception {
        var res = accion.andReturn().getResponse();
        String texto = res.getContentAsString(StandardCharsets.UTF_8);
        assertEquals(esperado, res.getStatus(), texto);
        return json.readTree(texto.isEmpty() ? "{}" : texto);
    }

    Sesion registrar(String nombre) throws Exception {
        var sesion = llamar(HttpMethod.POST, "/api/auth/register", null,
                Map.of("nombre", nombre, "correo", UUID.randomUUID() + "@test.co", "clave", "secreto1"), 201);
        return new Sesion(sesion.get("token").asText(), sesion.get("usuario").get("id").asText());
    }

    @BeforeEach
    void escenario() throws Exception {
        ana = registrar("Ana");
        beto = registrar("Beto");
        carla = registrar("Carla");
        externo = registrar("Externo");
        proyecto = llamar(HttpMethod.POST, "/api/proyectos", ana,
                Map.of("nombre", "Proyecto", "miembrosIds", List.of(beto.id(), carla.id())), 201).get("id").asText();
        tarea = llamar(HttpMethod.POST, "/api/proyectos/" + proyecto + "/tareas", ana,
                Map.of("titulo", "Tarea X", "asignadoId", beto.id()), 201).get("id").asText();
        urlComentarios = "/api/tareas/" + tarea + "/comentarios";
        urlAdjuntos = "/api/tareas/" + tarea + "/adjuntos";
    }

    JsonNode comentar(Sesion s, String texto, int estado) throws Exception {
        return llamar(HttpMethod.POST, urlComentarios, s, Map.of("texto", texto), estado);
    }

    ResultActions subir(Sesion s, String nombre, String tipo, byte[] contenido) throws Exception {
        return enviar(s, multipart(urlAdjuntos).file(new MockMultipartFile("archivo", nombre, tipo, contenido)));
    }

    long avisos(Sesion s, String mensaje) throws Exception {
        long total = 0;
        for (JsonNode aviso : llamar(HttpMethod.GET, "/api/notificaciones", s, null, 200)) {
            if (mensaje.equals(aviso.get("mensaje").asText())) total++;
        }
        return total;
    }

    @Test
    void comentariosSeCreanListanYEliminanConPermisos() throws Exception {
        var primero = comentar(carla, "  Primer comentario  ", 201);
        var segundo = comentar(beto, "Segundo comentario", 201);
        String url = "/api/comentarios/" + primero.get("id").asText();
        assertEquals(tarea, primero.get("tareaId").asText());
        assertEquals(carla.id(), primero.get("autorId").asText());
        assertEquals("Carla", primero.get("autorNombre").asText());
        assertEquals("Primer comentario", primero.get("texto").asText());
        assertTrue(primero.get("creadoEn").asLong() > 0);
        var lista = llamar(HttpMethod.GET, urlComentarios, ana, null, 200);
        assertEquals(2, lista.size());
        assertEquals(primero.get("id"), lista.get(0).get("id"));
        assertEquals(segundo.get("id"), lista.get(1).get("id"));

        llamar(HttpMethod.DELETE, url, ana, null, 403);
        assertEquals("Tarea no encontrada", llamar(HttpMethod.DELETE, url, externo, null, 404).get("error").asText());
        assertEquals("Tarea no encontrada", llamar(HttpMethod.GET, urlComentarios, externo, null, 404).get("error").asText());
        comentar(externo, "Sin acceso", 404);
        llamar(HttpMethod.DELETE, url, carla, null, 204);
        assertEquals(1, llamar(HttpMethod.GET, urlComentarios, ana, null, 200).size());
    }

    @Test
    void comentariosValidanTextoYAvisanSinRepetirDestinatarios() throws Exception {
        comentar(beto, " \t\n ", 400);
        comentar(beto, "x".repeat(2001), 400);
        comentar(carla, "Hola", 201);
        String mensaje = "Carla comentó en \"Tarea X\"";
        assertEquals(1, avisos(ana, mensaje));
        assertEquals(1, avisos(beto, mensaje));
        assertEquals(0, avisos(carla, mensaje));

        comentar(beto, "Soy el asignado", 201);
        assertEquals(0, avisos(beto, "Beto comentó en \"Tarea X\""));
        llamar(HttpMethod.PUT, "/api/tareas/" + tarea, ana, Map.of("asignadoId", ana.id()), 200);
        comentar(carla, "Reasignada", 201);
        assertEquals(2, avisos(ana, mensaje));
        assertEquals(1, avisos(beto, mensaje));
    }

    @Test
    void adjuntosListanMetadatosDescarganBytesYRespetanPermisos() throws Exception {
        var primero = respuesta(subir(beto, "carpeta\\ruta/fotografía \"1\".png", "application/octet-stream", PNG), 201);
        var segundo = respuesta(subir(beto, "otra.png", "image/png", PNG), 201);
        String id = primero.get("id").asText();
        String url = "/api/adjuntos/" + id;
        assertEquals(tarea, primero.get("tareaId").asText());
        assertEquals("fotografía \"1\".png", primero.get("nombre").asText());
        assertEquals("image/png", primero.get("tipo").asText());
        assertEquals(PNG.length, primero.get("tamano").asLong());
        assertEquals(beto.id(), primero.get("subidoPorId").asText());
        assertEquals("Beto", primero.get("subidoPorNombre").asText());
        assertTrue(primero.get("creadoEn").asLong() > 0);
        var lista = llamar(HttpMethod.GET, urlAdjuntos, ana, null, 200);
        assertEquals(2, lista.size());
        assertEquals(segundo.get("id"), lista.get(0).get("id"));
        assertEquals(primero.get("id"), lista.get(1).get("id"));
        assertFalse(lista.get(1).has("datos"));
        assertFalse(lista.get(1).has("contenido"));

        enviar(carla, get(url + "/contenido"))
                .andExpect(status().isOk()).andExpect(content().bytes(PNG))
                .andExpect(header().string(HttpHeaders.CONTENT_TYPE, "image/png"))
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename*=UTF-8''fotograf%C3%ADa%20%221%22.png"))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, "private, no-store"));
        assertEquals("Tarea no encontrada", llamar(HttpMethod.GET, urlAdjuntos, externo, null, 404).get("error").asText());
        assertEquals("Tarea no encontrada", llamar(HttpMethod.GET, url + "/contenido", externo, null, 404).get("error").asText());
        respuesta(subir(externo, "otra.png", "image/png", PNG), 404);
        llamar(HttpMethod.DELETE, url, carla, null, 403);
        llamar(HttpMethod.DELETE, url, beto, null, 204);
        assertFalse(datos.existsById(Long.valueOf(id)));
        llamar(HttpMethod.DELETE, "/api/adjuntos/" + segundo.get("id").asText(), ana, null, 204);
        assertEquals(0, llamar(HttpMethod.GET, urlAdjuntos, ana, null, 200).size());
    }

    @Test
    void adjuntosRechazanArchivosInvalidosYAplicanLaCuotaGlobal() throws Exception {
        var ejecutable = respuesta(subir(ana, "x.exe", "image/png", PNG), 400);
        assertEquals("Tipo de archivo no permitido", ejecutable.get("error").asText());
        respuesta(subir(ana, "x.png", "image/png", new byte[] { 1, 2 }), 400);
        respuesta(subir(ana, "x.txt", "text/plain", new byte[] { 'h', 0 }), 400);
        respuesta(subir(ana, "x.txt", "text/plain", new byte[0]), 400);
        respuesta(subir(ana, "x.png", "image/png", new byte[5 * 1024 * 1024 + 1]), 400);
        respuesta(enviar(ana, multipart(urlAdjuntos)), 400);

        long id = respuesta(subir(ana, "x.png", "image/png", PNG), 201).get("id").asLong();
        jdbc.update("update adjuntos set tamano = ? where id = ?", 100L * 1024 * 1024, id);
        try {
            assertEquals("Se alcanzó el límite de almacenamiento de adjuntos (100 MB)",
                    respuesta(subir(beto, "otra.png", "image/png", PNG), 409).get("error").asText());
        } finally {
            llamar(HttpMethod.DELETE, "/api/adjuntos/" + id, ana, null, 204);
        }
    }

    @Test
    void losIdentificadoresNoNumericosDevuelven404() throws Exception {
        llamar(HttpMethod.GET, "/api/tareas/abc/comentarios", ana, null, 404);
        llamar(HttpMethod.DELETE, "/api/comentarios/abc", ana, null, 404);
        llamar(HttpMethod.GET, "/api/tareas/abc/adjuntos", ana, null, 404);
        llamar(HttpMethod.GET, "/api/adjuntos/abc/contenido", ana, null, 404);
        llamar(HttpMethod.DELETE, "/api/adjuntos/abc", ana, null, 404);
    }

    @Test
    void eliminarTareaBorraComentariosMetadatosYBytes() throws Exception {
        comprobarBorrado(false);
    }

    @Test
    void eliminarProyectoBorraComentariosMetadatosYBytesDeSusTareas() throws Exception {
        comprobarBorrado(true);
    }

    private void comprobarBorrado(boolean eliminarProyecto) throws Exception {
        long comentario = comentar(beto, "Comentario", 201).get("id").asLong();
        long adjunto = respuesta(subir(beto, "x.png", "image/png", PNG), 201).get("id").asLong();
        assertTrue(datos.existsById(adjunto));

        if (eliminarProyecto) {
            String estado = "/api/tareas/" + tarea + "/estado";
            llamar(HttpMethod.PATCH, estado, beto, Map.of("estado", "EN_PROCESO", "version", 0), 200);
            llamar(HttpMethod.PATCH, estado, beto, Map.of("estado", "COMPLETADA", "version", 1), 200);
            llamar(HttpMethod.DELETE, "/api/proyectos/" + proyecto, ana, null, 204);
        } else {
            llamar(HttpMethod.DELETE, "/api/tareas/" + tarea, ana, null, 204);
        }

        assertFalse(comentarios.existsById(comentario));
        assertFalse(adjuntos.existsById(adjunto));
        assertFalse(datos.existsById(adjunto));
        llamar(HttpMethod.GET, urlComentarios, ana, null, 404);
    }
}
