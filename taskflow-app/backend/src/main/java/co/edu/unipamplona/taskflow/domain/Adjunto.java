package co.edu.unipamplona.taskflow.domain;

import jakarta.persistence.*;
import java.time.Instant;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

@Entity
@Table(name = "adjuntos")
public class Adjunto {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "tarea_id")
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Tarea tarea;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "subido_por_id")
    private Usuario subidoPor;
    @Column(nullable = false)
    private String nombre;
    @Column(nullable = false, length = 100)
    private String tipo;
    @Column(nullable = false)
    private long tamano;
    @Column(name = "creado_en", nullable = false)
    private Instant creadoEn = Instant.now();

    protected Adjunto() { }
    public Adjunto(Tarea tarea, Usuario subidoPor, String nombre, String tipo, long tamano) {
        this.tarea = tarea;
        this.subidoPor = subidoPor;
        this.nombre = nombre;
        this.tipo = tipo;
        this.tamano = tamano;
    }

    public Long getId() { return id; }
    public Tarea getTarea() { return tarea; }
    public Usuario getSubidoPor() { return subidoPor; }
    public String getNombre() { return nombre; }
    public String getTipo() { return tipo; }
    public long getTamano() { return tamano; }
    public Instant getCreadoEn() { return creadoEn; }
}
