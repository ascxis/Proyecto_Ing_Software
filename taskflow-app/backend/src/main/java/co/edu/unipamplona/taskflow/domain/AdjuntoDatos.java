package co.edu.unipamplona.taskflow.domain;

import jakarta.persistence.*;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "adjuntos_datos")
public class AdjuntoDatos {
    @Id
    @Column(name = "adjunto_id")
    private Long adjuntoId;
    @MapsId
    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "adjunto_id")
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Adjunto adjunto;
    @JdbcTypeCode(SqlTypes.VARBINARY)
    @Column(name = "datos", nullable = false, length = 5_242_880, columnDefinition = "bytea")
    private byte[] datos;

    protected AdjuntoDatos() { }
    public AdjuntoDatos(Adjunto adjunto, byte[] datos) {
        this.adjunto = adjunto;
        this.datos = datos;
    }

    public byte[] getDatos() { return datos; }
}
