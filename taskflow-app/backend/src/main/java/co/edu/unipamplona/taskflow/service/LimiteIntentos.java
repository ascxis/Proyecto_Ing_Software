package co.edu.unipamplona.taskflow.service;

import co.edu.unipamplona.taskflow.core.ReglaNegocioException;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;
import org.springframework.stereotype.Component;

/**
 * Límite de intentos de inicio de sesión, por correo (normalizado). Cada intento se reserva de forma atómica
 * ANTES de verificar la contraseña (así varias peticiones simultáneas no pasan todas la comprobación); un acierto
 * borra el contador. Tras {@value #MAXIMO} intentos fallidos en {@link #VENTANA}, el correo queda bloqueado hasta que
 * el más antiguo caduca. En memoria, con poda de entradas vencidas para que no crezca sin límite; suficiente para una
 * sola instancia (Render gratuito). Riesgo aceptado: un tercero puede bloquear temporalmente una cuenta ajena.
 */
@Component
public class LimiteIntentos {
    static final int MAXIMO = 5;
    static final Duration VENTANA = Duration.ofMinutes(15);
    static final int PODAR_DESDE = 1_000;

    private final Map<String, Deque<Instant>> intentos = new ConcurrentHashMap<>();
    private Supplier<Instant> reloj = Instant::now;

    void usarReloj(Supplier<Instant> reloj) { this.reloj = reloj; }       // solo para pruebas
    int entradas() { return intentos.size(); }                            // solo para pruebas

    private static String clave(String correo) { return correo == null ? "" : correo.trim().toLowerCase(Locale.ROOT); }

    private static void caducar(Deque<Instant> d, Instant limite) { while (!d.isEmpty() && d.peekFirst().isBefore(limite)) d.pollFirst(); }

    /** Reserva un intento; lanza DEMASIADOS_INTENTOS (429) si el correo ya agotó la ventana. */
    public void reservarIntento(String correo) {
        Instant ahora = reloj.get(), limite = ahora.minus(VENTANA);
        if (intentos.size() >= PODAR_DESDE) intentos.entrySet().removeIf(e -> e.getValue().isEmpty() || e.getValue().peekLast().isBefore(limite));
        intentos.compute(clave(correo), (k, d) -> {
            Deque<Instant> lista = d == null ? new ArrayDeque<>() : d;
            caducar(lista, limite);
            if (lista.size() >= MAXIMO) {
                long minutos = Math.max(1, Duration.between(ahora, lista.peekFirst().plus(VENTANA)).toMinutes() + 1);
                throw new ReglaNegocioException(ReglaNegocioException.Tipo.DEMASIADOS_INTENTOS,
                        "Demasiados intentos fallidos. Espera " + minutos + " min antes de volver a intentarlo.");
            }
            lista.addLast(ahora);
            return lista;
        });
    }

    /** Inicio de sesión correcto: el contador vuelve a cero. */
    public void limpiar(String correo) { intentos.remove(clave(correo)); }
}
