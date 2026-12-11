package co.edu.unipamplona.taskflow.service;

import co.edu.unipamplona.taskflow.core.ReglaNegocioException;
import co.edu.unipamplona.taskflow.domain.Usuario;
import co.edu.unipamplona.taskflow.dto.Dto.*;
import co.edu.unipamplona.taskflow.repo.UsuarioRepository;
import co.edu.unipamplona.taskflow.security.JwtService;
import java.util.List;
import java.util.regex.Pattern;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class AuthService {
    private static final Pattern CORREO = Pattern.compile("^\\S+@\\S+\\.\\S+$");
    private final UsuarioRepository usuarios;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final LimiteIntentos limite;

    public AuthService(UsuarioRepository usuarios, PasswordEncoder encoder, JwtService jwt, LimiteIntentos limite) {
        this.usuarios = usuarios; this.encoder = encoder; this.jwt = jwt; this.limite = limite;
    }

    /** RN-08: correo único y contraseña de al menos 6 caracteres; se guarda solo el hash. */
    public SesionDto registrar(RegistroReq r) {
        if (r.correo() == null || !CORREO.matcher(r.correo()).matches()) throw new ReglaNegocioException(ReglaNegocioException.Tipo.ENTRADA_INVALIDA, "Correo inválido");
        if (r.clave() == null || r.clave().length() < 6) throw new ReglaNegocioException(ReglaNegocioException.Tipo.ENTRADA_INVALIDA, "La contraseña debe tener al menos 6 caracteres");
        if (usuarios.existsByCorreoIgnoreCase(r.correo())) throw new ReglaNegocioException(ReglaNegocioException.Tipo.CONFLICTO, "El correo ya está registrado");
        String nombre = (r.nombre() == null || r.nombre().isBlank()) ? r.correo().substring(0, r.correo().indexOf('@')) : r.nombre();
        Usuario u = usuarios.save(new Usuario(nombre, r.correo(), encoder.encode(r.clave()), "Miembro"));
        return new SesionDto(jwt.generar(u.getId()), Mapeo.usuario(u));
    }

    /** Con límite de intentos: 5 fallos en 15 min por correo → 429 hasta que caduque el más antiguo. */
    public SesionDto iniciar(LoginReq r) {
        limite.exigirPermitido(r.correo());
        Usuario u = usuarios.findByCorreoIgnoreCase(r.correo() == null ? "" : r.correo())
                .filter(x -> r.clave() != null && encoder.matches(r.clave(), x.getClaveHash()))
                .orElse(null);
        if (u == null) {
            limite.registrarFallo(r.correo());
            throw new ReglaNegocioException(ReglaNegocioException.Tipo.NO_AUTENTICADO, "Correo o contraseña incorrectos");
        }
        limite.limpiar(r.correo());
        return new SesionDto(jwt.generar(u.getId()), Mapeo.usuario(u));
    }

    private Usuario actual(Long uid) {
        return usuarios.findById(uid).orElseThrow(() -> new ReglaNegocioException(ReglaNegocioException.Tipo.NO_AUTENTICADO, "No autenticado"));
    }

    /** El propio usuario, con su correo completo (restaura la sesión sin depender de datos guardados en el navegador). */
    public UsuarioDto yo(Long uid) { return Mapeo.usuario(actual(uid)); }

    @org.springframework.transaction.annotation.Transactional
    public UsuarioDto actualizarPerfil(Long uid, PerfilReq r) {
        String nombre = r.nombre() == null ? "" : r.nombre().strip();
        String cargo = r.cargo() == null ? "" : r.cargo().strip();
        if (nombre.isEmpty() || nombre.length() > 100) throw new ReglaNegocioException(ReglaNegocioException.Tipo.ENTRADA_INVALIDA, "El nombre es obligatorio (máximo 100 caracteres)");
        if (cargo.length() > 100) throw new ReglaNegocioException(ReglaNegocioException.Tipo.ENTRADA_INVALIDA, "El cargo admite como máximo 100 caracteres");
        Usuario u = actual(uid);
        u.actualizarPerfil(nombre, cargo);
        return Mapeo.usuario(usuarios.save(u));
    }

    /** RN-08 también al cambiarla: mínimo 6 caracteres; exige la contraseña actual. */
    @org.springframework.transaction.annotation.Transactional
    public void cambiarClave(Long uid, ClaveReq r) {
        Usuario u = actual(uid);
        if (r.actual() == null || !encoder.matches(r.actual(), u.getClaveHash()))
            throw new ReglaNegocioException(ReglaNegocioException.Tipo.ENTRADA_INVALIDA, "La contraseña actual no es correcta");
        if (r.nueva() == null || r.nueva().length() < 6)
            throw new ReglaNegocioException(ReglaNegocioException.Tipo.ENTRADA_INVALIDA, "La contraseña debe tener al menos 6 caracteres");
        if (r.nueva().equals(r.actual()))
            throw new ReglaNegocioException(ReglaNegocioException.Tipo.ENTRADA_INVALIDA, "La nueva contraseña debe ser distinta de la actual");
        u.cambiarClaveHash(encoder.encode(r.nueva()));
        usuarios.save(u);
    }

    /** Ley 1581: el correo completo solo se entrega a su titular; de los demás usuarios se devuelve enmascarado (a***@dominio). */
    public List<UsuarioDto> listar(Long solicitanteId) {
        return usuarios.findAll().stream().map(u -> u.getId().equals(solicitanteId)
                ? Mapeo.usuario(u)
                : new UsuarioDto(String.valueOf(u.getId()), u.getNombre(), enmascarar(u.getCorreo()), u.getCargo())).toList();
    }

    static String enmascarar(String correo) {
        if (correo == null) return null;
        int at = correo.indexOf('@');
        return at <= 0 ? "***" : correo.charAt(0) + "***" + correo.substring(at);
    }
}
