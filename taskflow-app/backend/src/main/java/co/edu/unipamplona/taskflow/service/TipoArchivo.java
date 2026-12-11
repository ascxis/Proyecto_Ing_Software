package co.edu.unipamplona.taskflow.service;

import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Optional;

final class TipoArchivo {
    private TipoArchivo() { }

    static Optional<String> detectar(String nombre, byte[] datos) {
        int punto = nombre.lastIndexOf('.');
        if (punto < 0) return Optional.empty();
        String extension = nombre.substring(punto + 1).toLowerCase(Locale.ROOT);
        String tipo = switch (extension) {
            case "png" -> coincide(datos, 0, 0x89, 0x50, 0x4E, 0x47) ? "image/png" : null;
            case "jpg", "jpeg" -> coincide(datos, 0, 0xFF, 0xD8, 0xFF) ? "image/jpeg" : null;
            case "gif" -> (coincide(datos, 0, "GIF87a") || coincide(datos, 0, "GIF89a")) ? "image/gif" : null;
            case "webp" -> (coincide(datos, 0, "RIFF") && coincide(datos, 8, "WEBP")) ? "image/webp" : null;
            case "pdf" -> coincide(datos, 0, "%PDF-") ? "application/pdf" : null;
            case "docx" -> office(datos, "wordprocessingml.document");
            case "xlsx" -> office(datos, "spreadsheetml.sheet");
            case "pptx" -> office(datos, "presentationml.presentation");
            case "txt" -> texto(datos, "plain");
            case "csv" -> texto(datos, "csv");
            case "md" -> texto(datos, "markdown");
            default -> null;
        };
        return Optional.ofNullable(tipo);
    }

    private static String office(byte[] datos, String subtipo) {
        return coincide(datos, 0, 'P', 'K', 3, 4) ? "application/vnd.openxmlformats-officedocument." + subtipo : null;
    }

    private static String texto(byte[] datos, String subtipo) {
        for (byte dato : datos) if (dato == 0) return null;
        try {
            StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(datos));
            return "text/" + subtipo + ";charset=utf-8";
        } catch (CharacterCodingException e) {
            return null;
        }
    }

    private static boolean coincide(byte[] datos, int inicio, String firma) {
        return coincide(datos, inicio, firma.chars().toArray());
    }

    private static boolean coincide(byte[] datos, int inicio, int... firma) {
        if (datos.length < inicio + firma.length) return false;
        for (int i = 0; i < firma.length; i++) {
            if (Byte.toUnsignedInt(datos[inicio + i]) != firma[i]) return false;
        }
        return true;
    }
}
