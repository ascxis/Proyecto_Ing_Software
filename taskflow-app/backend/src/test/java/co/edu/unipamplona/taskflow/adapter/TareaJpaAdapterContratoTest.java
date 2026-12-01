package co.edu.unipamplona.taskflow.adapter;

import co.edu.unipamplona.taskflow.core.TareaPuertoContrato;
import co.edu.unipamplona.taskflow.domain.*;
import co.edu.unipamplona.taskflow.repo.*;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

/** El adaptador real (JPA + H2) contra las mismas cláusulas que el doble en memoria (SW III, guía 07). */
@SpringBootTest
@ActiveProfiles("test")
class TareaJpaAdapterContratoTest extends TareaPuertoContrato {
    @Autowired TareaJpaAdapter adaptador;
    @Autowired UsuarioRepository usuarios;
    @Autowired ProyectoRepository proyectos;
    @Autowired TareaRepository tareas;

    private Usuario usuario(String nombre) {
        return usuarios.save(new Usuario(nombre, nombre + "-" + UUID.randomUUID() + "@test.co", "x", ""));
    }

    @Override protected Escenario escenario() {
        Usuario creador = usuario("Ana"), miembro = usuario("Beto"), ajeno = usuario("Ciro");
        Proyecto p = new Proyecto("P", "d", null, creador);
        p.agregarMiembro(creador, RolProyecto.CREADOR);
        p.agregarMiembro(miembro, RolProyecto.MIEMBRO);
        p = proyectos.save(p);
        Tarea t = tareas.save(new Tarea(p, "Tarea X", "x", Prioridad.MEDIA, null, miembro));
        return new Escenario(adaptador, t.getId(), miembro.getId(), ajeno.getId());
    }
}
