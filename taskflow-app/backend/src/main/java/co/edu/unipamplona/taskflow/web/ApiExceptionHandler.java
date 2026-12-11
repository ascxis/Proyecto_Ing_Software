package co.edu.unipamplona.taskflow.web;

import co.edu.unipamplona.taskflow.core.ReglaNegocioException;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.transaction.CannotCreateTransactionException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;

@RestControllerAdvice
public class ApiExceptionHandler {
    private static final Logger LOG = LoggerFactory.getLogger(ApiExceptionHandler.class);

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<Map<String, String>> negocio(ApiException e) {
        return ResponseEntity.status(e.getStatus()).body(Map.of("error", e.getMessage()));
    }

    /**
     * Errores de negocio tipados que llegan desde core y service (SW III, guía 05): solo esta capa conoce HTTP.
     * Se conserva el mismo código que antes devolvía cada servicio, de modo que el contrato OpenAPI no cambia.
     */
    @ExceptionHandler(ReglaNegocioException.class)
    public ResponseEntity<Map<String, String>> reglaNegocio(ReglaNegocioException e) {
        HttpStatus status = switch (e.tipo()) {
            case ENTRADA_INVALIDA -> HttpStatus.BAD_REQUEST;
            case NO_ENCONTRADA -> HttpStatus.NOT_FOUND;
            case PROHIBIDO -> HttpStatus.FORBIDDEN;
            case CONFLICTO -> HttpStatus.CONFLICT;
            case NO_AUTENTICADO -> HttpStatus.UNAUTHORIZED;
            case DEMASIADOS_INTENTOS -> HttpStatus.TOO_MANY_REQUESTS;
        };
        return ResponseEntity.status(status).body(Map.of("error", e.getMessage()));
    }

    /** Dos escrituras sobre la misma versión de una tarea: gana una y la otra recibe 409. */
    @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
    public ResponseEntity<Map<String, String>> concurrencia(ObjectOptimisticLockingFailureException e) {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("error", "La tarea fue modificada por otra persona; recarga e intenta de nuevo"));
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String, String>> archivoDemasiadoGrande() {
        return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE).body(Map.of("error", "El archivo supera 5 MB"));
    }

    @ExceptionHandler({MultipartException.class, MissingServletRequestPartException.class})
    public ResponseEntity<Map<String, String>> multipartInvalido() {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("error", "Solicitud de archivo inválida"));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, String>> cuerpoInvalido(HttpMessageNotReadableException e) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("error", "Solicitud inválida"));
    }

    /**
     * Base de datos inaccesible (postmortem de la guía 14): 503 con mensaje claro en lugar de un 500 genérico.
     * El detalle técnico va al log (sin datos personales), no al cliente.
     */
    @ExceptionHandler({CannotCreateTransactionException.class, DataAccessResourceFailureException.class})
    public ResponseEntity<Map<String, String>> baseNoDisponible(Exception e) {
        LOG.atError().addKeyValue("resultado", "base_no_disponible").addKeyValue("causa", e.getClass().getSimpleName())
                .log("la base de datos no responde");
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(Map.of("error", "Servicio temporalmente no disponible; intente de nuevo en unos minutos"));
    }
}
