package co.edu.unipamplona.taskflow.web;

import co.edu.unipamplona.taskflow.dto.Dto.ComentarioDto;
import co.edu.unipamplona.taskflow.dto.Dto.ComentarioReq;
import co.edu.unipamplona.taskflow.service.ComentarioService;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class ComentarioController {
    private final ComentarioService comentarios;

    public ComentarioController(ComentarioService comentarios) { this.comentarios = comentarios; }

    @GetMapping("/tareas/{id}/comentarios")
    public List<ComentarioDto> listar(Authentication a, @PathVariable String id) {
        return comentarios.listar(Actual.id(a), TareaController.num(id));
    }

    @PostMapping("/tareas/{id}/comentarios")
    @ResponseStatus(HttpStatus.CREATED)
    public ComentarioDto crear(Authentication a, @PathVariable String id, @RequestBody ComentarioReq r) {
        return comentarios.crear(Actual.id(a), TareaController.num(id), r.texto());
    }

    @DeleteMapping("/comentarios/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(Authentication a, @PathVariable String id) {
        comentarios.eliminar(Actual.id(a), TareaController.num(id));
    }
}
