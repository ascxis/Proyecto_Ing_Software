package co.edu.unipamplona.taskflow.repo;

import co.edu.unipamplona.taskflow.domain.TareaEtiqueta;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface TareaEtiquetaRepository extends JpaRepository<TareaEtiqueta, TareaEtiqueta.Clave> {
    interface Vinculo {
        Long getTareaId();
        Long getEtiquetaId();
    }

    List<TareaEtiqueta> findByTareaId(Long tareaId);

    @Query("""
            select v.tarea.id as tareaId, v.etiqueta.id as etiquetaId
            from TareaEtiqueta v where v.tarea.id in :ids order by v.etiqueta.id
            """)
    List<Vinculo> listarPorTareas(List<Long> ids);
}
