package co.edu.unipamplona.taskflow.domain;

import jakarta.persistence.*;
import java.time.Instant;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

@Entity
@Table(name = "comentarios")
public class Comentario {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "tarea_id")
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Tarea tarea;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "autor_id")
    private Usuario autor;
    @Column(nullable = false, length = 2000)
    private String texto;
    @Column(name = "creado_en", nullable = false)
    private Instant creadoEn = Instant.now();

    protected Comentario() { }
    public Comentario(Tarea tarea, Usuario autor, String texto) {
        this.tarea = tarea;
        this.autor = autor;
        this.texto = texto;
    }

    public Long getId() { return id; }
    public Tarea getTarea() { return tarea; }
    public Usuario getAutor() { return autor; }
    public String getTexto() { return texto; }
    public Instant getCreadoEn() { return creadoEn; }
}
