package co.edu.unipamplona.taskflow.web;

import co.edu.unipamplona.taskflow.dto.Dto.AdjuntoDto;
import co.edu.unipamplona.taskflow.service.AdjuntoService;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.util.UriUtils;

@RestController
@RequestMapping("/api")
public class AdjuntoController {
    private final AdjuntoService adjuntos;

    public AdjuntoController(AdjuntoService adjuntos) { this.adjuntos = adjuntos; }

    @GetMapping("/tareas/{id}/adjuntos")
    public List<AdjuntoDto> listar(Authentication a, @PathVariable String id) {
        return adjuntos.listar(Actual.id(a), TareaController.num(id));
    }

    @PostMapping(value = "/tareas/{id}/adjuntos", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public AdjuntoDto subir(Authentication a, @PathVariable String id, @RequestPart("archivo") MultipartFile archivo) {
        Long tareaId = TareaController.num(id);
        try {
            return adjuntos.subir(Actual.id(a), tareaId, archivo.getOriginalFilename(), archivo.getContentType(), archivo.getBytes());
        } catch (IOException e) {
            throw new MultipartException("No se pudo leer el archivo", e);
        }
    }

    @GetMapping("/adjuntos/{id}/contenido")
    public ResponseEntity<byte[]> descargar(Authentication a, @PathVariable String id) {
        var descarga = adjuntos.descargar(Actual.id(a), TareaController.num(id));
        var adjunto = descarga.adjunto();
        String nombre = UriUtils.encode(adjunto.nombre(), StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_TYPE, adjunto.tipo())
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename*=UTF-8''" + nombre)
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
                .body(descarga.contenido());
    }

    @DeleteMapping("/adjuntos/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(Authentication a, @PathVariable String id) {
        adjuntos.eliminar(Actual.id(a), TareaController.num(id));
    }
}
