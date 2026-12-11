package co.edu.unipamplona.taskflow.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.charset.StandardCharsets;
import java.util.Optional;
import java.util.stream.Stream;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

class TipoArchivoTest {
    private static final byte[] PNG = { (byte) 0x89, 0x50, 0x4E, 0x47 };
    private static final byte[] ZIP = { 'P', 'K', 3, 4 };
    private static final String OOXML = "application/vnd.openxmlformats-officedocument.";

    @ParameterizedTest
    @MethodSource("admitidos")
    void detectaElTipoCanonico(String nombre, byte[] datos, String tipo) {
        assertEquals(Optional.of(tipo), TipoArchivo.detectar(nombre, datos));
    }

    static Stream<Arguments> admitidos() {
        return Stream.of(
                Arguments.of("x.PNG", PNG, "image/png"),
                Arguments.of("x.jpeg", new byte[] { (byte) 0xFF, (byte) 0xD8, (byte) 0xFF }, "image/jpeg"),
                Arguments.of("x.gif", utf8("GIF87a"), "image/gif"),
                Arguments.of("x.gif", utf8("GIF89a"), "image/gif"),
                Arguments.of("x.webp", utf8("RIFF1234WEBP"), "image/webp"),
                Arguments.of("x.pdf", utf8("%PDF-"), "application/pdf"),
                Arguments.of("x.docx", ZIP, OOXML + "wordprocessingml.document"),
                Arguments.of("x.xlsx", ZIP, OOXML + "spreadsheetml.sheet"),
                Arguments.of("x.pptx", ZIP, OOXML + "presentationml.presentation"),
                Arguments.of("x.txt", utf8("Sí"), "text/plain;charset=utf-8"),
                Arguments.of("x.csv", utf8("a,b"), "text/csv;charset=utf-8"),
                Arguments.of("x.md", utf8("# Título"), "text/markdown;charset=utf-8")
        );
    }

    @ParameterizedTest
    @MethodSource("rechazados")
    void rechazaFirmasInvalidasYExtensionesNoPermitidas(String nombre, byte[] datos) {
        assertTrue(TipoArchivo.detectar(nombre, datos).isEmpty());
    }

    static Stream<Arguments> rechazados() {
        return Stream.of(
                Arguments.of("x.png", utf8("texto")),
                Arguments.of("x.exe", PNG),
                Arguments.of("x.zip", ZIP),
                Arguments.of("x.docx", utf8("sin firma ZIP")),
                Arguments.of("x.webp", utf8("RIFF1234WAVE")),
                Arguments.of("x.gif", utf8("GIF89")),
                Arguments.of("x.txt", new byte[] { 'a', 0 }),
                Arguments.of("x.csv", new byte[] { (byte) 0xC3, 0x28 }),
                Arguments.of("sin-extension", PNG)
        );
    }

    private static byte[] utf8(String texto) { return texto.getBytes(StandardCharsets.UTF_8); }
}
