package co.edu.unipamplona.taskflow.repo;

import co.edu.unipamplona.taskflow.domain.Adjunto;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface AdjuntoRepository extends JpaRepository<Adjunto, Long> {
    @EntityGraph(attributePaths = "subidoPor")
    List<Adjunto> findByTareaIdOrderByCreadoEnDescIdDesc(Long tareaId);

    @Query("select coalesce(sum(a.tamano), 0) from Adjunto a")
    long sumarTamano();
}
