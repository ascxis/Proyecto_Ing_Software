package co.edu.unipamplona.taskflow.domain;

import jakarta.persistence.*;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;
import java.time.Instant;

@Entity
@Table(name = "checklist_items")
public class ChecklistItem {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "tarea_id")
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Tarea tarea;
    @Column(nullable = false)
    private String texto;
    @Column(nullable = false)
    private boolean hecho;
    @Column(nullable = false)
    private int orden;
    @Column(name = "creado_en", nullable = false)
    private Instant creadoEn = Instant.now();

    protected ChecklistItem() { }
    public ChecklistItem(Tarea tarea, String texto, int orden) {
        this.tarea = tarea;
        this.texto = texto;
        this.orden = orden;
    }

    public Long getId() { return id; }
    public Tarea getTarea() { return tarea; }
    public String getTexto() { return texto; }
    public boolean isHecho() { return hecho; }
    public int getOrden() { return orden; }

    public void setTexto(String texto) { this.texto = texto; }
    public void setHecho(boolean hecho) { this.hecho = hecho; }
}
