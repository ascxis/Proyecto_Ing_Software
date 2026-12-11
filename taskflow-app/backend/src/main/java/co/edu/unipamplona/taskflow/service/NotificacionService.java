package co.edu.unipamplona.taskflow.service;

import co.edu.unipamplona.taskflow.core.ReglaNegocioException;
import co.edu.unipamplona.taskflow.domain.Notificacion;
import co.edu.unipamplona.taskflow.domain.Usuario;
import co.edu.unipamplona.taskflow.dto.Dto.NotificacionDto;
import co.edu.unipamplona.taskflow.repo.NotificacionRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NotificacionService {
    private final NotificacionRepository repo;
    public NotificacionService(NotificacionRepository repo) { this.repo = repo; }

    /** RN-05: toda asignación o cambio de estado deja una notificación sin leer para su destinatario. */
    /** Largo máximo de la columna notificaciones.mensaje (V2). Los títulos y nombres largos se recortan con «…». */
    static final int MAX_MENSAJE = 525;

    public void crear(Usuario destinatario, String mensaje) { repo.save(new Notificacion(destinatario, recortar(mensaje))); }

    static String recortar(String m) {
        if (m == null || m.length() <= MAX_MENSAJE) return m;
        int fin = MAX_MENSAJE - 1;
        if (Character.isHighSurrogate(m.charAt(fin - 1))) fin--;
        return m.substring(0, fin) + "…";
    }

    @Transactional(readOnly = true)
    public List<NotificacionDto> deUsuario(Long uid) {
        return repo.findTop20ByDestinatarioIdOrderByFechaDescIdDesc(uid).stream().map(Mapeo::notificacion).toList();
    }

    /** Marca como leídas todas las notificaciones del usuario (no solo las 20 que muestra el menú). */
    @Transactional
    public void leerTodas(Long uid) { repo.findByDestinatarioIdAndLeidaFalse(uid).forEach(Notificacion::marcarLeida); }

    @Transactional
    public NotificacionDto leer(Long uid, Long id) {
        Notificacion n = repo.findById(id).filter(x -> x.getDestinatario().getId().equals(uid))
                .orElseThrow(() -> new ReglaNegocioException(ReglaNegocioException.Tipo.NO_ENCONTRADA, "No encontrada"));
        n.marcarLeida();
        return Mapeo.notificacion(n);
    }
}
