package br.com.movseg.controller;

import br.com.movseg.dto.RastreabilidadeDtos;
import br.com.movseg.service.UnidadeMovelService;
import br.com.movseg.service.StorageService;
import org.springframework.http.HttpStatus;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import javax.sql.DataSource;
import java.sql.SQLException;

@RestController
@RequestMapping("/api/v1")
public class PublicoController {

    private final UnidadeMovelService unidadeService;
    private final StorageService storage;
    private final DataSource dataSource;

    public PublicoController(UnidadeMovelService unidadeService, StorageService storage, DataSource dataSource) {
        this.unidadeService = unidadeService;
        this.storage = storage;
        this.dataSource = dataSource;
    }

    @GetMapping("/health")
    public ResponseEntity<Map<String, String>> health() {
        boolean pronto = false;
        try (var conexao = dataSource.getConnection()) {
            pronto = conexao.isValid(2) && storage.disponivel();
        } catch (SQLException ignored) {
            // O estado de prontidão é usado pelo balanceador para retirar a instância.
        }
        return ResponseEntity.status(pronto ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE)
                .cacheControl(CacheControl.noStore()).body(Map.of("status", pronto ? "UP" : "DOWN", "sistema", "MovSeg API"));
    }

    @GetMapping("/publico/rastreio/{codigoQr}")
    public ResponseEntity<RastreabilidadeDtos.PublicoRastreioResponse> rastrearPublico(
            @PathVariable String codigoQr
    ) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(unidadeService.buscarPassaportePublico(codigoQr));
    }
}
