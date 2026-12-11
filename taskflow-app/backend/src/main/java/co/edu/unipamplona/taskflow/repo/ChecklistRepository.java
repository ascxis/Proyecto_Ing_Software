package co.edu.unipamplona.taskflow.repo;

import co.edu.unipamplona.taskflow.domain.ChecklistItem;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface ChecklistRepository extends JpaRepository<ChecklistItem, Long> {
    interface Conteo {
        Long getTareaId();
        int getTotal();
        int getHechos();
    }

    List<ChecklistItem> findByTareaIdOrderByOrdenAscIdAsc(Long tareaId);
    long countByTareaId(Long tareaId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from ChecklistItem c where c.id = :id")
    Optional<ChecklistItem> buscarParaEditar(Long id);

    @Query("select c.tarea.id from ChecklistItem c where c.id = :id")
    Long tareaDe(Long id);

    @Query("select coalesce(max(c.orden), 0) from ChecklistItem c where c.tarea.id = :tareaId")
    int ultimoOrden(Long tareaId);

    @Query("""
            select c.tarea.id as tareaId, count(c) as total,
                   sum(case when c.hecho = true then 1 else 0 end) as hechos
            from ChecklistItem c where c.tarea.id in :ids group by c.tarea.id
            """)
    List<Conteo> contarPorTareas(List<Long> ids);
}
