package co.edu.unipamplona.taskflow.repo;

import co.edu.unipamplona.taskflow.domain.Etiqueta;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface EtiquetaRepository extends JpaRepository<Etiqueta, Long> {
    List<Etiqueta> findByProyectoIdInOrderByIdAsc(List<Long> ids);
    List<Etiqueta> findByProyectoIdAndIdIn(Long proyectoId, List<Long> ids);
    long countByProyectoId(Long proyectoId);

    @Query("select e.proyecto.id from Etiqueta e where e.id = :id")
    Long proyectoDe(Long id);

    @Query("""
            select e.id from Etiqueta e
            where e.proyecto.id = :proyectoId and lower(e.nombre) = lower(:nombre)
            """)
    List<Long> idsConNombre(Long proyectoId, String nombre);
}
