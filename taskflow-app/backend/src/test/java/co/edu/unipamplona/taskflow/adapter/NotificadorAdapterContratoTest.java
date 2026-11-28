package co.edu.unipamplona.taskflow.adapter;

import co.edu.unipamplona.taskflow.core.NotificadorPuerto;
import co.edu.unipamplona.taskflow.core.NotificadorPuertoContrato;
import co.edu.unipamplona.taskflow.domain.Notificacion;
import co.edu.unipamplona.taskflow.domain.Usuario;
import co.edu.unipamplona.taskflow.repo.NotificacionRepository;
import co.edu.unipamplona.taskflow.repo.UsuarioRepository;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

/** El adaptador real (tabla notificaciones en H2) contra el mismo contrato que el doble del núcleo (SW III, guía 09). */
@SpringBootTest
@ActiveProfiles("test")
class NotificadorAdapterContratoTest extends NotificadorPuertoContrato {
    @Autowired NotificadorAdapter adaptador;
    @Autowired UsuarioRepository usuarios;
    @Autowired NotificacionRepository notificaciones;

    protected NotificadorPuerto notificador() { return adaptador; }
    protected long destinatarioExistente() { return usuarios.save(new Usuario("Ana", "ana-" + UUID.randomUUID() + "@test.co", "x", "")).getId(); }
    protected long destinatarioInexistente() { return 9_999_999L; }
    protected List<String> avisosDe(long d) {
        return notificaciones.findTop20ByDestinatarioIdOrderByFechaDescIdDesc(d).stream().map(Notificacion::getMensaje).toList();
    }
}
