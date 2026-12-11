package co.edu.unipamplona.taskflow.repo;

import co.edu.unipamplona.taskflow.domain.Proyecto;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ProyectoRepository extends JpaRepository<Proyecto, Long> {
    @Query(value = "select id from proyectos where id = :id for update", nativeQuery = true)
    Long bloquear(Long id); }
