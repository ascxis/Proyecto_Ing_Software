package co.edu.unipamplona.taskflow.repo;

import co.edu.unipamplona.taskflow.domain.Comentario;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ComentarioRepository extends JpaRepository<Comentario, Long> {
    @EntityGraph(attributePaths = "autor")
    List<Comentario> findByTareaIdOrderByCreadoEnAscIdAsc(Long tareaId);
}
