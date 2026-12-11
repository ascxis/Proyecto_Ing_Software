package co.edu.unipamplona.taskflow.domain;

import jakarta.persistence.*;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;
import java.io.Serializable;

@Entity
@Table(name = "tarea_etiquetas")
@IdClass(TareaEtiqueta.Clave.class)
public class TareaEtiqueta {
    public record Clave(Long tarea, Long etiqueta) implements Serializable { }

    @Id
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "tarea_id")
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Tarea tarea;
    @Id
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "etiqueta_id")
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Etiqueta etiqueta;

    protected TareaEtiqueta() { }
    public TareaEtiqueta(Tarea tarea, Etiqueta etiqueta) {
        this.tarea = tarea;
        this.etiqueta = etiqueta;
    }

    public Etiqueta getEtiqueta() { return etiqueta; }
}
