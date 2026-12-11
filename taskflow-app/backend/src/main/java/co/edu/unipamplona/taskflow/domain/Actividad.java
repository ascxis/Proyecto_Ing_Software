package co.edu.unipamplona.taskflow.domain;

import jakarta.persistence.*;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;
import java.time.Instant;

@Entity
@Table(name = "actividades")
public class Actividad {
    public enum Tipo {
        TAREA_CREADA, TAREA_EDITADA, ESTADO_CAMBIADO, TAREA_ELIMINADA, COMENTARIO, ADJUNTO_SUBIDO,
        ADJUNTO_ELIMINADO, PASO_COMPLETADO, ETIQUETAS_CAMBIADAS, PROYECTO_CREADO, PROYECTO_EDITADO,
        MIEMBRO_AGREGADO, MIEMBRO_QUITADO
    }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "proyecto_id")
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Proyecto proyecto;
    // El historial conserva el identificador aunque se elimine la tarea.
    @Column(name = "tarea_id")
    private Long tareaId;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "autor_id")
    private Usuario autor;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private Tipo tipo;
    @Column(nullable = false, length = 525)
    private String detalle;
    @Column(name = "creado_en", nullable = false)
    private Instant creadoEn = Instant.now();

    protected Actividad() { }
    public Actividad(Proyecto proyecto, Long tareaId, Usuario autor, Tipo tipo, String detalle) {
        this.proyecto = proyecto;
        this.tareaId = tareaId;
        this.autor = autor;
        this.tipo = tipo;
        this.detalle = detalle;
    }

    public Long getId() { return id; }
    public Proyecto getProyecto() { return proyecto; }
    public Long getTareaId() { return tareaId; }
    public Usuario getAutor() { return autor; }
    public Tipo getTipo() { return tipo; }
    public String getDetalle() { return detalle; }
    public Instant getCreadoEn() { return creadoEn; }
}
