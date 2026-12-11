package co.edu.unipamplona.taskflow.domain;

import jakarta.persistence.*;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

@Entity
@Table(name = "etiquetas")
public class Etiqueta {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "proyecto_id")
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Proyecto proyecto;
    @Column(nullable = false, length = 40)
    private String nombre;
    @Column(nullable = false, length = 20)
    private String color;

    protected Etiqueta() { }
    public Etiqueta(Proyecto proyecto, String nombre, String color) {
        this.proyecto = proyecto;
        actualizar(nombre, color);
    }

    public Long getId() { return id; }
    public Proyecto getProyecto() { return proyecto; }
    public String getNombre() { return nombre; }
    public String getColor() { return color; }

    public void actualizar(String nombre, String color) {
        this.nombre = nombre;
        this.color = color;
    }
}
