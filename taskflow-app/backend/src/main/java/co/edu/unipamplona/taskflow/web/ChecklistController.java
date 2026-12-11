package co.edu.unipamplona.taskflow.web;

import co.edu.unipamplona.taskflow.dto.Dto.*;
import co.edu.unipamplona.taskflow.service.ChecklistService;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import static co.edu.unipamplona.taskflow.web.TareaController.num;

@RestController
@RequestMapping("/api")
public class ChecklistController {
    private final ChecklistService checklist;

    public ChecklistController(ChecklistService checklist) { this.checklist = checklist; }

    @GetMapping("/tareas/{id}/checklist")
    public List<ChecklistItemDto> listar(Authentication a, @PathVariable String id) {
        return checklist.listar(Actual.id(a), num(id));
    }

    @PostMapping("/tareas/{id}/checklist")
    @ResponseStatus(HttpStatus.CREATED)
    public ChecklistItemDto crear(Authentication a, @PathVariable String id, @RequestBody ChecklistReq req) {
        return checklist.crear(Actual.id(a), num(id), req);
    }

    @PutMapping("/checklist/{id}")
    public ChecklistItemDto editar(Authentication a, @PathVariable String id, @RequestBody ChecklistReq req) {
        return checklist.editar(Actual.id(a), num(id), req);
    }

    @DeleteMapping("/checklist/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(Authentication a, @PathVariable String id) {
        checklist.eliminar(Actual.id(a), num(id));
    }
}
