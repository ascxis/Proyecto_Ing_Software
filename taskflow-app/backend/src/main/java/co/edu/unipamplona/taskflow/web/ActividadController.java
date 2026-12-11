package co.edu.unipamplona.taskflow.web;

import co.edu.unipamplona.taskflow.dto.Dto.*;
import co.edu.unipamplona.taskflow.service.ActividadService;
import co.edu.unipamplona.taskflow.service.ProyectoService;
import co.edu.unipamplona.taskflow.service.TareaService;
import java.util.List;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import static co.edu.unipamplona.taskflow.web.TareaController.num;

@RestController
@RequestMapping("/api")
public class ActividadController {
    private final ActividadService actividad;
    private final ProyectoService proyectos;
    private final TareaService tareas;

    public ActividadController(ActividadService actividad, ProyectoService proyectos, TareaService tareas) {
        this.actividad = actividad;
        this.proyectos = proyectos;
        this.tareas = tareas;
    }

    @GetMapping("/actividad")
    public List<ActividadDto> deUsuario(Authentication a, @RequestParam(defaultValue = "30") int limite) {
        return actividad.deUsuario(Actual.id(a), limite);
    }

    @GetMapping("/proyectos/{id}/actividad")
    public List<ActividadDto> deProyecto(Authentication a, @PathVariable String id, @RequestParam(defaultValue = "50") int limite) {
        return proyectos.actividad(Actual.id(a), num(id), limite);
    }

    @GetMapping("/tareas/{id}/actividad")
    public List<ActividadDto> deTarea(Authentication a, @PathVariable String id) {
        return tareas.actividad(Actual.id(a), num(id));
    }
}
