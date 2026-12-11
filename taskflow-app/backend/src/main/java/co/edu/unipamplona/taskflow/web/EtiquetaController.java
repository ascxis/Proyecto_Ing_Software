package co.edu.unipamplona.taskflow.web;

import co.edu.unipamplona.taskflow.dto.Dto.*;
import co.edu.unipamplona.taskflow.service.EtiquetaService;
import co.edu.unipamplona.taskflow.service.TareaService;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import static co.edu.unipamplona.taskflow.web.TareaController.num;

@RestController
@RequestMapping("/api")
public class EtiquetaController {
    private final EtiquetaService etiquetas;
    private final TareaService tareas;

    public EtiquetaController(EtiquetaService etiquetas, TareaService tareas) {
        this.etiquetas = etiquetas;
        this.tareas = tareas;
    }

    @GetMapping("/proyectos/{id}/etiquetas")
    public List<EtiquetaDto> listar(Authentication a, @PathVariable String id) {
        return etiquetas.listar(Actual.id(a), num(id));
    }

    @PostMapping("/proyectos/{id}/etiquetas")
    @ResponseStatus(HttpStatus.CREATED)
    public EtiquetaDto crear(Authentication a, @PathVariable String id, @RequestBody EtiquetaReq req) {
        return etiquetas.crear(Actual.id(a), num(id), req);
    }

    @PutMapping("/etiquetas/{id}")
    public EtiquetaDto editar(Authentication a, @PathVariable String id, @RequestBody EtiquetaReq req) {
        return etiquetas.editar(Actual.id(a), num(id), req);
    }

    @DeleteMapping("/etiquetas/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(Authentication a, @PathVariable String id) {
        etiquetas.eliminar(Actual.id(a), num(id));
    }

    @PutMapping("/tareas/{id}/etiquetas")
    public TareaDto reemplazar(Authentication a, @PathVariable String id, @RequestBody EtiquetasTareaReq req) {
        return tareas.reemplazarEtiquetas(Actual.id(a), num(id), req);
    }
}
