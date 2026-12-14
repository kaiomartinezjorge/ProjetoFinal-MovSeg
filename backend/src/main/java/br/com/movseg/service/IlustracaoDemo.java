package br.com.movseg.service;

import br.com.movseg.domain.enums.EtapaRastreabilidade;
import br.com.movseg.domain.enums.TipoEvidencia;
import org.springframework.web.util.HtmlUtils;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Optional;

// O conteúdo de v1 participa dos hashes persistidos. Para alterar as ilustrações,
// crie uma nova versão e mantenha as anteriores disponíveis para leitura.
public record IlustracaoDemo(String codigoQr, EtapaRastreabilidade etapa, TipoEvidencia tipo,
                             String legenda, String bgHex, String badge) {
    private static final List<IlustracaoDemo> EXEMPLOS = List.of(
        new IlustracaoDemo("MOV-SEC-8893-XP", EtapaRastreabilidade.FABRICACAO,
                TipoEvidencia.FOTO_PRODUTO, "Furação Minifix OK", "#0B2545", "CNC & Minifix"),
        new IlustracaoDemo("MOV-SEC-8893-XP", EtapaRastreabilidade.INSPECAO,
                TipoEvidencia.FOTO_PRODUTO, "Inspeção Espelho & Portas", "#134074", "CQ 100% Aprovado"),
        new IlustracaoDemo("MOV-SEC-8893-XP", EtapaRastreabilidade.EMBALAGEM,
                TipoEvidencia.FOTO_EMBALAGEM, "Cantoneiras EPS & Lacre Stretch", "#2A9D8F", "Embalagem 84.2kg"),
        new IlustracaoDemo("MOV-SEC-8893-XP", EtapaRastreabilidade.EXPEDICAO,
                TipoEvidencia.FOTO_CARGA, "Carga Amarrada no Baú", "#395f95", "Doca 04 NF-e 145.892"),
        new IlustracaoDemo("MOV-SEC-8893-XP", EtapaRastreabilidade.TRANSPORTE,
                TipoEvidencia.FOTO_LACRE, "Lacre #LC-8821 Íntegro", "#0B2545", "Lacre #LC-8821"),
        new IlustracaoDemo("MOV-SEC-5520-RK", EtapaRastreabilidade.FABRICACAO,
                TipoEvidencia.FOTO_PRODUTO, "Painel ripado conferido", "#0B2545", "Usinagem concluída"),
        new IlustracaoDemo("MOV-SEC-5520-RK", EtapaRastreabilidade.INSPECAO,
                TipoEvidencia.FOTO_PRODUTO, "Quinas e painel vistoriados", "#134074", "Inspeção concluída"),
        new IlustracaoDemo("MOV-SEC-5520-RK", EtapaRastreabilidade.EMBALAGEM,
                TipoEvidencia.FOTO_EMBALAGEM, "Embalagem e lacre conferidos", "#2A9D8F", "Volumes protegidos"),
        new IlustracaoDemo("MOV-SEC-5520-RK", EtapaRastreabilidade.EXPEDICAO,
                TipoEvidencia.FOTO_CARGA, "Volumes carregados", "#395F95", "Saída da fábrica"),
        new IlustracaoDemo("MOV-SEC-5520-RK", EtapaRastreabilidade.TRANSPORTE,
                TipoEvidencia.FOTO_LACRE, "Conferência durante o transporte", "#0B2545", "Antes da entrega"),
        new IlustracaoDemo("MOV-SEC-5520-RK", EtapaRastreabilidade.RECEBIMENTO,
                TipoEvidencia.FOTO_AVARIA, "Avaria na Quina Inferior", "#E76F51", "Divergência na Entrega")
    );

    public static IlustracaoDemo daEtapa(String codigoQr, EtapaRastreabilidade etapa) {
        return EXEMPLOS.stream().filter(i -> i.codigoQr.equals(codigoQr) && i.etapa == etapa)
                .findFirst().orElseThrow();
    }

    static Optional<IlustracaoDemo> buscar(String chave) {
        return EXEMPLOS.stream().filter(i -> i.chave().equals(chave)).findFirst();
    }

    public String chave() {
        return "tcc/v1/" + codigoQr + "/" + etapa.name() + ".svg";
    }

    public byte[] conteudo() {
        String svg = String.format("""
                <svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
                  <rect width="640" height="360" fill="%s"/>
                  <rect x="24" y="24" width="592" height="312" rx="12" fill="none" stroke="#8DA9C4" stroke-opacity="0.45" stroke-width="2"/>
                  <text x="44" y="74" fill="#EEF4F8" font-family="monospace" font-size="18" font-weight="bold">MOVSEG • ILUSTRAÇÃO DE DEMONSTRAÇÃO</text>
                  <text x="44" y="130" fill="#FFFFFF" font-family="sans-serif" font-size="28" font-weight="bold">%s</text>
                  <text x="44" y="175" fill="#9DC3FF" font-family="monospace" font-size="16">QR: %s | ETAPA: %s</text>
                  <rect x="44" y="250" width="240" height="44" rx="6" fill="#001026"/>
                  <text x="64" y="278" fill="#2A9D8F" font-family="monospace" font-size="16" font-weight="bold">%s</text>
                </svg>
                """, bgHex,
                HtmlUtils.htmlEscape(legenda, StandardCharsets.UTF_8.name()),
                HtmlUtils.htmlEscape(codigoQr, StandardCharsets.UTF_8.name()),
                etapa.name(),
                HtmlUtils.htmlEscape(badge, StandardCharsets.UTF_8.name()));
        return svg.getBytes(StandardCharsets.UTF_8);
    }
}
