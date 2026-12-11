package co.edu.unipamplona.taskflow.repo;

import co.edu.unipamplona.taskflow.domain.Actividad;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ActividadRepository extends JpaRepository<Actividad, Long> {
    @EntityGraph(attributePaths = "autor")
    List<Actividad> findByProyectoIdOrderByCreadoEnDescIdDesc(Long proyectoId, Pageable pagina);

    @EntityGraph(attributePaths = "autor")
    List<Actividad> findByTareaIdOrderByCreadoEnDescIdDesc(Long tareaId, Pageable pagina);

    @EntityGraph(attributePaths = "autor")
    @Query("""
            select a from Actividad a
            where a.proyecto.id in (select m.proyecto.id from MiembroProyecto m where m.usuario.id = :uid)
            order by a.creadoEn desc, a.id desc
            """)
    List<Actividad> deUsuario(Long uid, Pageable pagina);
}
