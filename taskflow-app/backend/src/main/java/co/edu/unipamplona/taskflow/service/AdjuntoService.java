package co.edu.unipamplona.taskflow.service;

import co.edu.unipamplona.taskflow.core.ReglaNegocioException;
import co.edu.unipamplona.taskflow.domain.*;
import co.edu.unipamplona.taskflow.dto.Dto.AdjuntoDto;
import co.edu.unipamplona.taskflow.repo.*;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import static co.edu.unipamplona.taskflow.core.ReglaNegocioException.Tipo.*;

@Service
public class AdjuntoService {
    private static final int MAX_ARCHIVO = 5 * 1024 * 1024;
    private static final long MAX_ALMACENAMIENTO = 100L * 1024 * 1024;

    private final AdjuntoRepository adjuntos;
    private final AdjuntoDatosRepository datos;
    private final TareaService tareas;
    private final UsuarioRepository usuarios;
    private final JdbcTemplate jdbc;
    private final TransactionTemplate transaccion;
    private final ActividadService actividad;

    public AdjuntoService(AdjuntoRepository adjuntos, AdjuntoDatosRepository datos, TareaService tareas,
                          UsuarioRepository usuarios, JdbcTemplate jdbc, PlatformTransactionManager gestor, ActividadService actividad) {
        this.adjuntos = adjuntos;
        this.datos = datos;
        this.tareas = tareas;
        this.usuarios = usuarios;
        this.jdbc = jdbc;
        this.transaccion = new TransactionTemplate(gestor);
        this.actividad = actividad;
    }

    @Transactional(readOnly = true)
    public List<AdjuntoDto> listar(Long uid, Long tareaId) {
        tareas.cargar(tareaId, uid);
        return adjuntos.findByTareaIdOrderByCreadoEnDescIdDesc(tareaId).stream().map(Mapeo::adjunto).toList();
    }

    // H2 en memoria comparte esta instancia. PostgreSQL también coordina las distintas instancias de la API.
    public synchronized AdjuntoDto subir(Long uid, Long tareaId, String nombreOriginal, String tipoDeclarado, byte[] contenido) {
        return transaccion.execute(estado -> {
            Tarea tarea = tareas.cargar(tareaId, uid);
            if (contenido == null || contenido.length == 0)
                throw new ReglaNegocioException(ENTRADA_INVALIDA, "El archivo está vacío");
            if (contenido.length > MAX_ARCHIVO)
                throw new ReglaNegocioException(ENTRADA_INVALIDA, "El archivo supera 5 MB");

            String nombre = nombreSeguro(nombreOriginal);
            // El tipo declarado por el cliente no sustituye la extensión ni la firma del archivo.
            String tipo = TipoArchivo.detectar(nombre, contenido)
                    .orElseThrow(() -> new ReglaNegocioException(ENTRADA_INVALIDA, "Tipo de archivo no permitido"));
            nombre = limitarNombre(nombre);

            bloquearCuotaPostgres();
            if (adjuntos.sumarTamano() + contenido.length > MAX_ALMACENAMIENTO)
                throw new ReglaNegocioException(CONFLICTO, "Se alcanzó el límite de almacenamiento de adjuntos (100 MB)");

            Adjunto adjunto = adjuntos.save(new Adjunto(tarea, usuarios.getReferenceById(uid), nombre, tipo, contenido.length));
            datos.save(new AdjuntoDatos(adjunto, contenido));
            Usuario autor = adjunto.getSubidoPor();
            actividad.registrar(tarea.getProyecto(), tareaId, autor, Actividad.Tipo.ADJUNTO_SUBIDO,
                    autor.getNombre() + " subió \"" + nombre + "\" a \"" + tarea.getTitulo() + "\"");
            return Mapeo.adjunto(adjunto);
        });
    }

    private void bloquearCuotaPostgres() {
        jdbc.execute((ConnectionCallback<Void>) conexion -> {
            if ("PostgreSQL".equals(conexion.getMetaData().getDatabaseProductName())) {
                try (var sentencia = conexion.createStatement()) {
                    // Clave compartida por todas las subidas de TaskFlow en esta base.
                    sentencia.execute("SELECT pg_advisory_xact_lock(1413893185, 1)");
                }
            }
            return null;
        });
    }

    private static String nombreSeguro(String original) {
        if (original == null) return "archivo";
        int separador = Math.max(original.lastIndexOf('/'), original.lastIndexOf('\\'));
        String nombre = original.substring(separador + 1).replaceAll("\\p{Cc}", "").strip();
        return nombre.isEmpty() ? "archivo" : nombre;
    }

    private static String limitarNombre(String nombre) {
        if (nombre.length() <= 255) return nombre;
        String extension = nombre.substring(nombre.lastIndexOf('.'));
        int limite = 255 - extension.length();
        if (Character.isHighSurrogate(nombre.charAt(limite - 1))) limite--;
        return nombre.substring(0, limite) + extension;
    }

    /** Metadatos y bytes de un adjunto. equals/hashCode/toString consideran el contenido del arreglo (Sonar S6218). */
    public record Descarga(AdjuntoDto adjunto, byte[] contenido) {
        @Override public boolean equals(Object o) {
            return o instanceof Descarga d && Objects.equals(adjunto, d.adjunto) && Arrays.equals(contenido, d.contenido);
        }
        @Override public int hashCode() { return 31 * Objects.hashCode(adjunto) + Arrays.hashCode(contenido); }
        @Override public String toString() { return "Descarga[adjunto=" + adjunto + ", contenido=" + (contenido == null ? 0 : contenido.length) + " bytes]"; }
    }

    @Transactional(readOnly = true)
    public Descarga descargar(Long uid, Long adjuntoId) {
        Adjunto adjunto = cargar(uid, adjuntoId);
        AdjuntoDatos contenido = datos.findById(adjuntoId)
                .orElseThrow(() -> new ReglaNegocioException(NO_ENCONTRADA, "Adjunto no encontrado"));
        return new Descarga(Mapeo.adjunto(adjunto), contenido.getDatos());
    }

    @Transactional
    public void eliminar(Long uid, Long adjuntoId) {
        Adjunto adjunto = cargar(uid, adjuntoId);
        if (!adjunto.getSubidoPor().getId().equals(uid) && !adjunto.getTarea().getProyecto().getCreador().getId().equals(uid))
            throw new ReglaNegocioException(PROHIBIDO, "Solo quien subió el adjunto o el creador del proyecto puede eliminarlo");
        Usuario autor = usuarios.getReferenceById(uid);
        Tarea tarea = adjunto.getTarea();
        actividad.registrar(tarea.getProyecto(), tarea.getId(), autor, Actividad.Tipo.ADJUNTO_ELIMINADO,
                autor.getNombre() + " eliminó el adjunto \"" + adjunto.getNombre() + "\" de \"" + tarea.getTitulo() + "\"");
        adjuntos.delete(adjunto);
    }

    private Adjunto cargar(Long uid, Long adjuntoId) {
        Adjunto adjunto = adjuntos.findById(adjuntoId)
                .orElseThrow(() -> new ReglaNegocioException(NO_ENCONTRADA, "Adjunto no encontrado"));
        tareas.cargar(adjunto.getTarea().getId(), uid);
        return adjunto;
    }
}
