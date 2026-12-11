package co.edu.unipamplona.taskflow;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.http.HttpMethod.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityManagerFactory;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.StreamSupport;
import org.hibernate.SessionFactory;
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

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PlusBackendTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired EntityManagerFactory emf;

    record Sesion(String token, String id) { }

    Sesion ana, beto, carla, externo;
    String proyecto, tarea, pasos, etiquetas;

    @BeforeEach
    void escenario() throws Exception {
        ana = registrar("Ana");
        beto = registrar("Beto");
        carla = registrar("Carla");
        externo = registrar("Externo");
        proyecto = "/api/proyectos/" + crearProyecto(ana, List.of(beto.id(), carla.id()));
        tarea = "/api/tareas/" + crearTarea(proyecto, "Diseñar login", beto).get("id").asText();
        pasos = tarea + "/checklist";
        etiquetas = proyecto + "/etiquetas";
    }

    @Test
    void checklistPermiteAlCreadorYAlAsignadoYCalculaConteos() throws Exception {
        llamar(GET, pasos, externo, null, 404);
        paso(carla, "Sin permiso", 403);
        paso(ana, "  ", 400);
        paso(ana, "a".repeat(256), 400);
        JsonNode primero = paso(beto, "  Primer paso  ", 201);
        JsonNode segundo = paso(ana, "Segundo paso", 201);
        assertEquals("Primer paso", primero.get("texto").asText());
        assertEquals(tarea.substring(tarea.lastIndexOf('/') + 1), primero.get("tareaId").asText());
        assertFalse(primero.get("hecho").asBoolean());
        String url = "/api/checklist/" + primero.get("id").asText();
        llamar(PUT, url, externo, Map.of("hecho", true), 404);
        llamar(DELETE, url, externo, null, 404);
        llamar(DELETE, url, carla, null, 403);
        llamar(PUT, url, carla, Map.of("hecho", true), 403);
        llamar(PUT, url, ana, Map.of("texto", ""), 400);
        assertEquals("Validar acceso", llamar(PUT, url, beto, Map.of("texto", " Validar acceso ", "hecho", true), 200).get("texto").asText());
        llamar(PUT, url, beto, Map.of("hecho", true), 200);

        var lista = llamar(GET, pasos, carla, null, 200);
        assertEquals(primero.get("id"), lista.get(0).get("id"));
        assertEquals(segundo.get("id"), lista.get(1).get("id"));
        assertTrue(lista.get(0).get("orden").asInt() < lista.get(1).get("orden").asInt());
        var dto = llamar(GET, proyecto + "/tareas", carla, null, 200).get(0);
        assertEquals(2, dto.get("checklistTotal").asInt());
        assertEquals(1, dto.get("checklistHechos").asInt());
        assertEquals(List.of("PASO_COMPLETADO", "TAREA_CREADA"), tipos(llamar(GET, tarea + "/actividad", beto, null, 200)));
        llamar(PUT, url, ana, Map.of("hecho", false), 200);
        assertEquals(0, llamar(GET, "/api/tareas", ana, null, 200).get(0).get("checklistHechos").asInt());
        llamar(DELETE, url, beto, null, 204);
        llamar(DELETE, url, beto, null, 404);
        assertEquals(1, llamar(GET, pasos, ana, null, 200).size());
    }

    @Test
    void etiquetasValidanPermisosNombreColorYProyectoYSePuedenReemplazar() throws Exception {
        llamar(GET, etiquetas, externo, null, 404);
        llamar(GET, proyecto + "/tareas", externo, null, 404);
        etiqueta(beto, "Sin permiso", "azul", 403);
        etiqueta(externo, "Sin acceso", "azul", 404);
        etiqueta(ana, "   ", "azul", 400);
        etiqueta(ana, "x".repeat(41), "azul", 400);
        etiqueta(ana, "Web", "magenta", 400);
        llamar(POST, etiquetas, ana, Map.of("nombre", "Web"), 400);
        JsonNode web = etiqueta(ana, "  Web  ", "azul", 201);
        String idWeb = web.get("id").asText();
        assertEquals("Web", web.get("nombre").asText());
        etiqueta(ana, "wEB", "gris", 409);
        String idApi = etiqueta(ana, "API", "verde", 201).get("id").asText();
        String url = "/api/etiquetas/" + idWeb;
        llamar(PUT, url, ana, Map.of("nombre", "api", "color", "rosa"), 409);
        llamar(PUT, url, beto, Map.of("nombre", "UX", "color", "violeta"), 403);
        llamar(PUT, url, externo, Map.of("nombre", "UX", "color", "violeta"), 404);
        llamar(DELETE, url, beto, null, 403);
        assertEquals("violeta", llamar(PUT, url, ana, Map.of("nombre", "WEB", "color", "violeta"), 200).get("color").asText());

        String ajeno = "/api/proyectos/" + crearProyecto(externo, List.of()) + "/etiquetas";
        String idAjena = llamar(POST, ajeno, externo, Map.of("nombre", "Ajena", "color", "rojo"), 201).get("id").asText();
        asignar(ana, List.of(idAjena), 400);
        asignar(ana, List.of("invalida"), 400);
        llamar(PUT, tarea + "/etiquetas", ana, Map.of(), 400);
        asignar(beto, List.of(idWeb), 403);
        asignar(externo, List.of(idWeb), 404);
        asignar(ana, List.of(idWeb, idApi, idWeb), 200);
        assertEquals(2, llamar(GET, "/api/tareas", beto, null, 200).get(0).get("etiquetasIds").size());
        assertEquals(llamar(GET, etiquetas, beto, null, 200), llamar(GET, "/api/proyectos", beto, null, 200).get(0).get("etiquetas"));

        assertEquals(idWeb, asignar(ana, List.of(idWeb), 200).get("etiquetasIds").get(0).asText());
        asignar(ana, List.of(idWeb), 200);
        assertEquals(List.of("ETIQUETAS_CAMBIADAS", "ETIQUETAS_CAMBIADAS", "TAREA_CREADA"),
                tipos(llamar(GET, tarea + "/actividad", ana, null, 200)));
        assertEquals(0, asignar(ana, List.of(), 200).get("etiquetasIds").size());
        asignar(ana, List.of(idWeb), 200);
        llamar(DELETE, url, ana, null, 204);
        llamar(DELETE, url, ana, null, 404);
        assertEquals(0, llamar(GET, proyecto + "/tareas", beto, null, 200).get(0).get("etiquetasIds").size());
    }

    @Test
    void aplicaLasCuotasDeCincuentaPasosYVeinteEtiquetas() throws Exception {
        for (int i = 1; i <= 50; i++) assertEquals(i, paso(beto, "Paso " + i, 201).get("orden").asInt());
        paso(beto, "Excede la cuota", 409);
        for (int i = 1; i <= 20; i++) etiqueta(ana, "Etiqueta " + i, "gris", 201);
        etiqueta(ana, "Excede la cuota", "gris", 409);
    }

    @Test
    void completadaEnSeFijaSeConservaYSeBorraConLaTransicion() throws Exception {
        var inicial = llamar(GET, "/api/tareas", beto, null, 200).get(0);
        assertTrue(inicial.get("creadaEn").asLong() > 0);
        assertTrue(inicial.get("completadaEn").isNull());
        cambiar("INVALIDO", 0, 400);
        cambiar("EN_PROCESO", 0, 200);
        var completa = cambiar("COMPLETADA", 1, 200);
        long fecha = completa.get("completadaEn").asLong();
        assertTrue(fecha >= inicial.get("creadaEn").asLong());
        assertEquals(fecha, cambiar("COMPLETADA", 2, 200).get("completadaEn").asLong());
        assertTrue(cambiar("EN_PROCESO", 2, 200).get("completadaEn").isNull());
        assertTrue(cambiar("PENDIENTE", 3, 200).get("completadaEn").isNull());
        var lista = llamar(GET, tarea + "/actividad", carla, null, 200);
        assertEquals(List.of("ESTADO_CAMBIADO", "ESTADO_CAMBIADO", "ESTADO_CAMBIADO", "ESTADO_CAMBIADO", "TAREA_CREADA"), tipos(lista));
        assertEquals("Beto cambió \"Diseñar login\" a completada", lista.get(2).get("detalle").asText());
    }

    @Test
    void actividadOrdenaLimitaYFiltraPorMembresia() throws Exception {
        assertEquals(0, llamar(GET, "/api/actividad", externo, null, 200).size());
        assertEquals(0, llamar(GET, "/api/actividad?limite=100", externo, null, 200).size());
        llamar(GET, "/api/actividad?limite=0", ana, null, 400);
        llamar(GET, proyecto + "/actividad?limite=101", ana, null, 400);
        llamar(GET, proyecto + "/actividad", externo, null, 404);
        llamar(GET, tarea + "/actividad", externo, null, 404);

        llamar(PUT, proyecto, ana, Map.of("nombre", "Proyecto editado"), 200);
        llamar(PUT, tarea, ana, Map.of("titulo", "Diseñar acceso"), 200);
        llamar(PUT, tarea, ana, Map.of("titulo", "Diseñar acceso"), 200);   // sin cambios: no debe registrar otra edición
        assertEquals(1, tipos(llamar(GET, tarea + "/actividad", ana, null, 200)).stream().filter("TAREA_EDITADA"::equals).count());
        llamar(POST, tarea + "/comentarios", carla, Map.of("texto", "x".repeat(1500)), 201);
        var lista = llamar(GET, proyecto + "/actividad?limite=2", beto, null, 200);
        assertEquals(List.of("COMENTARIO", "TAREA_EDITADA"), tipos(lista));
        assertTrue(lista.get(0).get("creadoEn").asLong() >= lista.get(1).get("creadoEn").asLong());
        assertEquals(carla.id(), lista.get(0).get("autorId").asText());
        assertEquals("Carla", lista.get(0).get("autorNombre").asText());
        assertEquals(525, lista.get(0).get("detalle").asText().length());

        var subida = mvc.perform(multipart(tarea + "/adjuntos")
                .file(new MockMultipartFile("archivo", "prueba.txt", "text/plain", "hola".getBytes(StandardCharsets.UTF_8)))
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + carla.token())).andReturn().getResponse();
        assertEquals(201, subida.getStatus());
        llamar(DELETE, "/api/adjuntos/" + json.readTree(subida.getContentAsString()).get("id").asText(), carla, null, 204);
        assertEquals(List.of("ADJUNTO_ELIMINADO", "ADJUNTO_SUBIDO"),
                tipos(llamar(GET, "/api/actividad?limite=2", carla, null, 200)));

        crearProyecto(externo, List.of());
        llamar(POST, proyecto + "/miembros", ana, Map.of("usuarioId", externo.id()), 200);
        var alta = llamar(GET, "/api/actividad?limite=1", externo, null, 200).get(0);
        assertEquals("MIEMBRO_AGREGADO", alta.get("tipo").asText());
        assertTrue(alta.get("tareaId").isNull());
        llamar(DELETE, proyecto + "/miembros/" + externo.id(), ana, null, 200);
        assertEquals(List.of("MIEMBRO_QUITADO"), tipos(llamar(GET, proyecto + "/actividad?limite=1", ana, null, 200)));
        assertEquals(List.of("PROYECTO_CREADO"), tipos(llamar(GET, "/api/actividad", externo, null, 200)));
    }

    @Test
    void borrarTareaConservaActividadYBorrarProyectoEliminaTodo() throws Exception {
        long tid = Long.parseLong(tarea.substring(tarea.lastIndexOf('/') + 1));
        long pid = Long.parseLong(proyecto.substring(proyecto.lastIndexOf('/') + 1));
        paso(ana, "Paso", 201);
        String id = etiqueta(ana, "Etiqueta", "rojo", 201).get("id").asText();
        asignar(ana, List.of(id), 200);
        llamar(DELETE, tarea, ana, null, 204);
        assertEquals(0, filas("checklist_items", "tarea_id", tid));
        assertEquals(0, filas("tarea_etiquetas", "tarea_id", tid));
        assertTrue(filas("actividades", "tarea_id", tid) > 1);
        assertEquals(tid, llamar(GET, proyecto + "/actividad?limite=1", beto, null, 200).get(0).get("tareaId").asLong());
        assertEquals(List.of("TAREA_ELIMINADA"), tipos(llamar(GET, proyecto + "/actividad?limite=1", beto, null, 200)));
        llamar(GET, tarea + "/actividad", beto, null, 404);

        long activa = crearTarea(proyecto, "Otra tarea", beto).get("id").asLong();
        tarea = "/api/tareas/" + activa;
        pasos = tarea + "/checklist";
        paso(ana, "Otro paso", 201);
        asignar(ana, List.of(id), 200);
        cambiar("EN_PROCESO", 0, 200);
        cambiar("COMPLETADA", 1, 200);
        llamar(DELETE, proyecto, ana, null, 204);
        assertEquals(0, filas("checklist_items", "tarea_id", activa));
        assertEquals(0, filas("tarea_etiquetas", "tarea_id", activa));
        assertEquals(0, filas("etiquetas", "proyecto_id", pid));
        assertEquals(0, filas("actividades", "proyecto_id", pid));
        assertEquals(0, llamar(GET, "/api/actividad", beto, null, 200).size());
    }

    @Test
    void elNumeroDeConsultasDeTareasNoCreceConElListado() throws Exception {
        var estadisticas = emf.unwrap(SessionFactory.class).getStatistics();
        boolean anterior = estadisticas.isStatisticsEnabled();
        estadisticas.setStatisticsEnabled(true);
        try {
            long globalAntes = consultas("/api/tareas");
            long proyectoAntes = consultas(proyecto + "/tareas");
            for (int i = 0; i < 4; i++) {
                crearTarea(proyecto, "Tarea adicional " + i, carla);
                String otro = "/api/proyectos/" + crearProyecto(ana, List.of(beto.id()));
                crearTarea(otro, "Otra tarea " + i, beto);
            }
            assertEquals(globalAntes, consultas("/api/tareas"));
            assertEquals(proyectoAntes, consultas(proyecto + "/tareas"));
        } finally {
            estadisticas.setStatisticsEnabled(anterior);
        }
    }

    private long consultas(String url) throws Exception {
        var estadisticas = emf.unwrap(SessionFactory.class).getStatistics();
        long antes = estadisticas.getPrepareStatementCount();
        llamar(GET, url, beto, null, 200);
        return estadisticas.getPrepareStatementCount() - antes;
    }

    private int filas(String tabla, String columna, long id) {
        return jdbc.queryForObject("select count(*) from " + tabla + " where " + columna + " = ?", Integer.class, id);
    }

    private static List<String> tipos(JsonNode lista) {
        return StreamSupport.stream(lista.spliterator(), false).map(a -> a.get("tipo").asText()).toList();
    }

    private JsonNode paso(Sesion sesion, String texto, int estado) throws Exception {
        return llamar(POST, pasos, sesion, Map.of("texto", texto), estado);
    }

    private JsonNode etiqueta(Sesion sesion, String nombre, String color, int estado) throws Exception {
        return llamar(POST, etiquetas, sesion, Map.of("nombre", nombre, "color", color), estado);
    }

    private JsonNode asignar(Sesion sesion, List<String> ids, int estado) throws Exception {
        return llamar(PUT, tarea + "/etiquetas", sesion, Map.of("etiquetasIds", ids), estado);
    }

    private JsonNode cambiar(String estado, int version, int esperado) throws Exception {
        return llamar(PATCH, tarea + "/estado", beto, Map.of("estado", estado, "version", version), esperado);
    }

    private String crearProyecto(Sesion creador, List<String> miembros) throws Exception {
        return llamar(POST, "/api/proyectos", creador, Map.of("nombre", "Proyecto", "miembrosIds", miembros), 201).get("id").asText();
    }

    private JsonNode crearTarea(String url, String titulo, Sesion asignado) throws Exception {
        return llamar(POST, url + "/tareas", ana, Map.of("titulo", titulo, "asignadoId", asignado.id()), 201);
    }

    private Sesion registrar(String nombre) throws Exception {
        var sesion = llamar(POST, "/api/auth/register", null,
                Map.of("nombre", nombre, "correo", UUID.randomUUID() + "@test.co", "clave", "secreto1"), 201);
        return new Sesion(sesion.get("token").asText(), sesion.get("usuario").get("id").asText());
    }

    private JsonNode llamar(HttpMethod metodo, String url, Sesion sesion, Object cuerpo, int esperado) throws Exception {
        var solicitud = request(metodo, url).contentType(MediaType.APPLICATION_JSON);
        if (sesion != null) solicitud.header(HttpHeaders.AUTHORIZATION, "Bearer " + sesion.token());
        if (cuerpo != null) solicitud.content(json.writeValueAsString(cuerpo));
        var respuesta = mvc.perform(solicitud).andReturn().getResponse();
        String texto = respuesta.getContentAsString(StandardCharsets.UTF_8);
        assertEquals(esperado, respuesta.getStatus(), texto);
        return json.readTree(texto.isEmpty() ? "{}" : texto);
    }
}
