package co.edu.unipamplona.taskflow.service;

import co.edu.unipamplona.taskflow.core.ReglaNegocioException;
import co.edu.unipamplona.taskflow.domain.Etiqueta;
import co.edu.unipamplona.taskflow.domain.Proyecto;
import co.edu.unipamplona.taskflow.dto.Dto.*;
import co.edu.unipamplona.taskflow.repo.EtiquetaRepository;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import static co.edu.unipamplona.taskflow.core.ReglaNegocioException.Tipo.*;

@Service
public class EtiquetaService {
    private static final Set<String> COLORES = Set.of("gris", "rojo", "naranja", "amarillo", "verde",
            "azul", "indigo", "violeta", "rosa");

    private final EtiquetaRepository etiquetas;
    private final ProyectoService proyectos;

    public EtiquetaService(EtiquetaRepository etiquetas, ProyectoService proyectos) {
        this.etiquetas = etiquetas;
        this.proyectos = proyectos;
    }

    @Transactional(readOnly = true)
    public List<EtiquetaDto> listar(Long uid, Long proyectoId) {
        proyectos.cargarVisible(proyectoId, uid);
        return etiquetas.findByProyectoIdInOrderByIdAsc(List.of(proyectoId)).stream().map(Mapeo::etiqueta).toList();
    }

    @Transactional
    public EtiquetaDto crear(Long uid, Long proyectoId, EtiquetaReq req) {
        Proyecto proyecto = cargarParaEditar(uid, proyectoId);
        String nombre = validar(req);
        if (etiquetas.countByProyectoId(proyectoId) >= 20)
            throw new ReglaNegocioException(CONFLICTO, "El proyecto admite hasta 20 etiquetas");
        exigirNombreDisponible(proyectoId, nombre, null);
        return Mapeo.etiqueta(etiquetas.save(new Etiqueta(proyecto, nombre, req.color())));
    }

    @Transactional
    public EtiquetaDto editar(Long uid, Long id, EtiquetaReq req) {
        Etiqueta etiqueta = cargarEtiquetaParaEditar(uid, id);
        String nombre = validar(req);
        exigirNombreDisponible(etiqueta.getProyecto().getId(), nombre, id);
        etiqueta.actualizar(nombre, req.color());
        return Mapeo.etiqueta(etiqueta);
    }

    @Transactional
    public void eliminar(Long uid, Long id) { etiquetas.delete(cargarEtiquetaParaEditar(uid, id)); }

    private Etiqueta cargarEtiquetaParaEditar(Long uid, Long id) {
        Long proyectoId = etiquetas.proyectoDe(id);
        if (proyectoId == null) throw new ReglaNegocioException(NO_ENCONTRADA, "Etiqueta no encontrada");
        cargarParaEditar(uid, proyectoId);
        return etiquetas.findById(id).orElseThrow(() -> new ReglaNegocioException(NO_ENCONTRADA, "Etiqueta no encontrada"));
    }

    private Proyecto cargarParaEditar(Long uid, Long proyectoId) {
        Proyecto proyecto = proyectos.cargarVisible(proyectoId, uid);
        ProyectoService.exigirCreador(proyecto, uid, "puede gestionar etiquetas");
        // El bloqueo agrupa la comprobación de cuota y nombre con la escritura en ambas bases.
        proyectos.bloquear(proyectoId);
        return proyecto;
    }

    private static String validar(EtiquetaReq req) {
        String nombre = req.nombre() == null ? "" : req.nombre().strip();
        if (nombre.isEmpty() || nombre.length() > 40 || nombre.indexOf('\0') >= 0)
            throw new ReglaNegocioException(ENTRADA_INVALIDA, "La etiqueta debe tener entre 1 y 40 caracteres válidos");
        if (req.color() == null || !COLORES.contains(req.color()))
            throw new ReglaNegocioException(ENTRADA_INVALIDA, "Color de etiqueta inválido");
        return nombre;
    }

    private void exigirNombreDisponible(Long proyectoId, String nombre, Long etiquetaId) {
        if (etiquetas.idsConNombre(proyectoId, nombre).stream().anyMatch(id -> !id.equals(etiquetaId)))
            throw new ReglaNegocioException(CONFLICTO, "Ya existe una etiqueta con ese nombre");
    }
}
