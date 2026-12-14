package br.com.movseg.controller;

import io.micrometer.core.instrument.MeterRegistry;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
public class MetricasClienteController {
    public enum Evento { LCP, INP, CLS, ERRO_WEB, ERRO_FLUTTER, ERRO_DART }
    public record Medida(@NotNull Evento evento, @NotNull @PositiveOrZero @Max(600000) Double valor) {}
    private final MeterRegistry registro;

    public MetricasClienteController(MeterRegistry registro) {
        this.registro = registro;
    }

    @PostMapping("/api/v1/dashboard/metricas")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void registrar(@RequestBody @Valid Medida medida) {
        registro.summary("movseg.cliente", "evento", medida.evento().name()).record(medida.valor());
    }
}
