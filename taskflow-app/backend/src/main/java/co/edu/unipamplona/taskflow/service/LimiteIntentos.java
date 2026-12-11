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
 * Límite de intentos fallidos de inicio de sesión, por correo (normalizado). Tras {@value #MAXIMO} fallos en
 * {@link #VENTANA}, el correo queda bloqueado hasta que el fallo más antiguo de la ventana caduca. En memoria:
 * suficiente para una sola instancia (Render gratuito); con varias instancias haría falta un almacén compartido.
 * Riesgo aceptado: un tercero puede bloquear temporalmente una cuenta ajena probando contraseñas falsas.
 */
@Component
public class LimiteIntentos {
    static final int MAXIMO = 5;
    static final Duration VENTANA = Duration.ofMinutes(15);

    private final Map<String, Deque<Instant>> fallos = new ConcurrentHashMap<>();
    private Supplier<Instant> reloj = Instant::now;

    void usarReloj(Supplier<Instant> reloj) { this.reloj = reloj; }       // solo para pruebas

    private static String clave(String correo) { return correo == null ? "" : correo.trim().toLowerCase(Locale.ROOT); }

    private Deque<Instant> vigentes(String clave) {
        Deque<Instant> d = fallos.computeIfAbsent(clave, k -> new ArrayDeque<>());
        Instant limite = reloj.get().minus(VENTANA);
        synchronized (d) { while (!d.isEmpty() && d.peekFirst().isBefore(limite)) d.pollFirst(); }
        return d;
    }

    /** Lanza DEMASIADOS_INTENTOS (429) si el correo está bloqueado. */
    public void exigirPermitido(String correo) {
        Deque<Instant> d = vigentes(clave(correo));
        synchronized (d) {
            if (d.size() >= MAXIMO) {
                long minutos = Math.max(1, Duration.between(reloj.get(), d.peekFirst().plus(VENTANA)).toMinutes() + 1);
                throw new ReglaNegocioException(ReglaNegocioException.Tipo.DEMASIADOS_INTENTOS,
                        "Demasiados intentos fallidos. Espera " + minutos + " min antes de volver a intentarlo.");
            }
        }
    }

    public void registrarFallo(String correo) {
        Deque<Instant> d = vigentes(clave(correo));
        synchronized (d) { d.addLast(reloj.get()); }
    }

    public void limpiar(String correo) { fallos.remove(clave(correo)); }
}
