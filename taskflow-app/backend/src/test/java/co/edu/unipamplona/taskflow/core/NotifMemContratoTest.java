package co.edu.unipamplona.taskflow.core;

import java.util.List;

/** El doble que usaban las pruebas del núcleo desde SW II, evaluado contra el contrato. */
class NotifMemContratoTest extends NotificadorPuertoContrato {
    private final CambiarEstadoTareaTest.NotifMem n = new CambiarEstadoTareaTest.NotifMem();
    protected NotificadorPuerto notificador() { return n; }
    protected long destinatarioExistente() { return 1; }
    protected long destinatarioInexistente() { return 999; }
    protected List<String> avisosDe(long d) { return n.enviados.stream().filter(s -> s.startsWith(d + ":")).map(s -> s.substring(s.indexOf(':') + 1)).toList(); }
}
