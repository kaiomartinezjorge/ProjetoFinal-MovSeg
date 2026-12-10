package br.com.movseg.service;

import javax.imageio.ImageIO;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.Locale;
import java.util.Set;

final class FormatoEvidencia {
    private FormatoEvidencia() {}

    static boolean confere(Path arquivo, String tipo) throws IOException {
        try (var entrada = new RandomAccessFile(arquivo.toFile(), "r")) {
            byte[] bytes = new byte[(int) Math.min(entrada.length(), 4096)];
            entrada.readFully(bytes);
            String prefixo = new String(bytes, StandardCharsets.ISO_8859_1);
            return switch (tipo) {
                case "image/jpeg", "image/png", "image/gif", "image/bmp" -> imagemReconhecida(arquivo, tipo);
                case "image/webp" -> prefixo.startsWith("RIFF") && prefixo.startsWith("WEBP", 8)
                        && (prefixo.startsWith("VP8 ", 12) || prefixo.startsWith("VP8L", 12) || prefixo.startsWith("VP8X", 12));
                case "image/avif" -> temMarca(prefixo, Set.of("avif", "avis"));
                case "image/heic", "image/heif" -> temMarca(prefixo, Set.of("heic", "heix", "hevc", "hevx", "mif1", "msf1"));
                case "video/mp4", "video/x-m4v", "video/quicktime", "video/3gpp" -> videoIso(entrada);
                case "video/webm" -> prefixo.startsWith("\u001aE\u00df\u00a3") && prefixo.contains("webm");
                case "video/ogg" -> prefixo.startsWith("OggS") && prefixo.contains("theora");
                case "application/pdf" -> prefixo.startsWith("%PDF-") && terminaPdf(entrada);
                default -> false;
            };
        }
    }

    private static boolean imagemReconhecida(Path arquivo, String tipo) throws IOException {
        try (var stream = ImageIO.createImageInputStream(arquivo.toFile())) {
            var readers = ImageIO.getImageReaders(stream);
            if (!readers.hasNext()) return false;
            var reader = readers.next();
            try {
                if (!tipo.equals("image/" + reader.getFormatName().toLowerCase(Locale.ROOT))) return false;
                reader.setInput(stream, true, true);
                long pixels = (long) reader.getWidth(0) * reader.getHeight(0);
                return pixels > 0 && pixels <= 24_000_000 && reader.read(0) != null;
            } finally {
                reader.dispose();
            }
        }
    }

    private static boolean temMarca(String prefixo, Set<String> marcas) {
        if (prefixo.length() < 16 || !prefixo.startsWith("ftyp", 4)) return false;
        int tamanho = java.nio.ByteBuffer.wrap(prefixo.getBytes(StandardCharsets.ISO_8859_1)).getInt();
        if (tamanho < 16 || tamanho > prefixo.length()) return false;
        for (int indice = 8; indice + 4 <= tamanho; indice += 4) {
            if (indice != 12 && marcas.contains(prefixo.substring(indice, indice + 4))) return true;
        }
        return false;
    }

    private static boolean videoIso(RandomAccessFile arquivo) throws IOException {
        long total = arquivo.length();
        long posicao = 0;
        boolean metadados = false;
        boolean midia = false;
        for (int caixas = 0; posicao <= total - 8 && caixas < 4096; caixas++) {
            arquivo.seek(posicao);
            long tamanho = Integer.toUnsignedLong(arquivo.readInt());
            byte[] codigo = new byte[4];
            arquivo.readFully(codigo);
            String tipo = new String(codigo, StandardCharsets.US_ASCII);
            int cabecalho = 8;
            if (tamanho == 1 && total - posicao >= 16) {
                tamanho = arquivo.readLong();
                cabecalho = 16;
            } else if (tamanho == 0) {
                tamanho = total - posicao;
            }
            if (tamanho < cabecalho || tamanho > total - posicao) return false;
            if (tipo.equals("moov") && tamanho > cabecalho) metadados = true;
            if (tipo.equals("mdat") && tamanho > cabecalho) midia = true;
            posicao += tamanho;
        }
        return posicao == total && metadados && midia;
    }

    private static boolean terminaPdf(RandomAccessFile arquivo) throws IOException {
        int ultimaParte = (int) Math.min(arquivo.length(), 1024);
        arquivo.seek(arquivo.length() - ultimaParte);
        byte[] sufixo = new byte[ultimaParte];
        arquivo.readFully(sufixo);
        return new String(sufixo, StandardCharsets.ISO_8859_1).stripTrailing().endsWith("%%EOF");
    }
}
