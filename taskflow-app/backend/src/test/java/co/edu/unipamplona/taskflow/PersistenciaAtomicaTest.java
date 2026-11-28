package co.edu.unipamplona.taskflow;

import static org.junit.jupiter.api.Assertions.*;

import co.edu.unipamplona.taskflow.core.NotificadorPuerto;
import co.edu.unipamplona.taskflow.domain.*;
import co.edu.unipamplona.taskflow.dto.Dto.EstadoReq;
import co.edu.unipamplona.taskflow.repo.*;
import co.edu.unipamplona.taskflow.service.TareaService;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.test.context.ActiveProfiles;

/**
 * SW III, guía 14: atomicidad y repetición del cambio de estado.
 * La transacción de TareaService.cambiarEstado abarca dos escrituras: el estado de la tarea (con @Version)
 * y la notificación al creador. Si la segunda falla, la primera debe revertirse.
 */
@SpringBootTest
@ActiveProfiles("test")
@Import(PersistenciaAtomicaTest.NotificadorConFallo.class)
class PersistenciaAtomicaTest {
    /** Envuelve al adaptador real; cuando FALLAR está activo, primero escribe la notificación y luego lanza un error. */
    @TestConfiguration
    static class NotificadorConFallo {
        static final AtomicBoolean FALLAR = new AtomicBoolean(false);
        @Bean @Primary NotificadorPuerto notificadorConFallo(co.edu.unipamplona.taskflow.adapter.NotificadorAdapter real) {
            return (destinatario, mensaje) -> {
                real.avisar(destinatario, mensaje);
                if (FALLAR.get()) throw new IllegalStateException("fallo inyectado después de escribir la notificación");
            };
        }
    }

    @Autowired TareaService servicio;
    @Autowired UsuarioRepository usuarios;
    @Autowired ProyectoRepository proyectos;
    @Autowired TareaRepository tareas;
    @Autowired NotificacionRepository notificaciones;

    Usuario ana, beto;
    Long tareaId;

    @BeforeEach void escenario() {
        NotificadorConFallo.FALLAR.set(false);
        ana = usuarios.save(new Usuario("Ana", "ana-" + UUID.randomUUID() + "@test.co", "x", ""));
        beto = usuarios.save(new Usuario("Beto", "beto-" + UUID.randomUUID() + "@test.co", "x", ""));
        Proyecto p = new Proyecto("P", "d", null, ana);
        p.agregarMiembro(ana, RolProyecto.CREADOR);
        p.agregarMiembro(beto, RolProyecto.MIEMBRO);
        p = proyectos.save(p);
        tareaId = tareas.save(FabricaTarea.crear(p, "Tarea X", "x", Prioridad.MEDIA, null, beto)).getId();
    }

    private long avisosDeAna() { return notificaciones.findTop20ByDestinatarioIdOrderByFechaDescIdDesc(ana.getId()).size(); }

    @Test void atomicidad_siFallaLaSegundaEscritura_elEstadoYLaVersionConservanSuValorInicial() {
        NotificadorConFallo.FALLAR.set(true);
        assertThrows(IllegalStateException.class, () -> servicio.cambiarEstado(beto.getId(), tareaId, new EstadoReq("EN_PROCESO", 0L)));
        Tarea t = tareas.findById(tareaId).orElseThrow();
        assertEquals(Estado.PENDIENTE, t.getEstado(), "estado inicial");
        assertEquals(0L, t.getVersion(), "versión inicial");
        assertEquals(0, avisosDeAna(), "la notificación escrita antes del fallo también se revierte");
    }

    @Test void caminoNominal_ambasEscriturasQuedanConfirmadas() {
        var r = servicio.cambiarEstado(beto.getId(), tareaId, new EstadoReq("EN_PROCESO", 0L));
        assertEquals("EN_PROCESO", r.estado());
        assertEquals(1, r.version());
        assertEquals(1, avisosDeAna());
    }

    @Test void repeticion_mismaSolicitudDosVeces_noRepiteElEfecto() {
        servicio.cambiarEstado(beto.getId(), tareaId, new EstadoReq("EN_PROCESO", 0L));
        var segunda = servicio.cambiarEstado(beto.getId(), tareaId, new EstadoReq("EN_PROCESO", 1L));
        assertEquals("EN_PROCESO", segunda.estado());
        assertEquals(1, segunda.version(), "la versión no vuelve a subir");
        assertEquals(1, avisosDeAna(), "no hay segunda notificación");
    }
}
