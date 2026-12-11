package co.edu.unipamplona.taskflow.service;

import co.edu.unipamplona.taskflow.core.ReglaNegocioException;
import co.edu.unipamplona.taskflow.domain.Actividad;
import co.edu.unipamplona.taskflow.domain.Proyecto;
import co.edu.unipamplona.taskflow.domain.Usuario;
import co.edu.unipamplona.taskflow.dto.Dto.ActividadDto;
import co.edu.unipamplona.taskflow.repo.ActividadRepository;
import java.util.List;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import static co.edu.unipamplona.taskflow.core.ReglaNegocioException.Tipo.ENTRADA_INVALIDA;

@Service
public class ActividadService {
    private static final int MAX_DETALLE = 525;
    private static final int MAX_LIMITE = 100;

    private final ActividadRepository actividades;

    public ActividadService(ActividadRepository actividades) { this.actividades = actividades; }

    public void registrar(Proyecto proyecto, Long tareaId, Usuario autor, Actividad.Tipo tipo, String detalle) {
        if (detalle.length() > MAX_DETALLE) {
            int corte = Character.isHighSurrogate(detalle.charAt(MAX_DETALLE - 1)) ? MAX_DETALLE - 1 : MAX_DETALLE;
            detalle = detalle.substring(0, corte);
        }
        actividades.save(new Actividad(proyecto, tareaId, autor, tipo, detalle));
    }

    List<ActividadDto> deProyecto(Long proyectoId, int limite) {
        return actividades.findByProyectoIdOrderByCreadoEnDescIdDesc(proyectoId, pagina(limite))
                .stream().map(Mapeo::actividad).toList();
    }

    List<ActividadDto> deTarea(Long tareaId) {
        return actividades.findByTareaIdOrderByCreadoEnDescIdDesc(tareaId, pagina(MAX_LIMITE))
                .stream().map(Mapeo::actividad).toList();
    }

    @Transactional(readOnly = true)
    public List<ActividadDto> deUsuario(Long uid, int limite) {
        return actividades.deUsuario(uid, pagina(limite)).stream().map(Mapeo::actividad).toList();
    }

    private static PageRequest pagina(int limite) {
        if (limite < 1 || limite > MAX_LIMITE)
            throw new ReglaNegocioException(ENTRADA_INVALIDA, "El límite debe estar entre 1 y 100");
        return PageRequest.of(0, limite);
    }
}
