package br.com.movseg.config;

import br.com.movseg.service.StorageService;
import org.springframework.boot.health.contributor.Health;
import org.springframework.boot.health.contributor.HealthIndicator;
import org.springframework.stereotype.Component;

@Component("evidencias")
final class EvidenciasHealthIndicator implements HealthIndicator {
    private final StorageService storage;

    EvidenciasHealthIndicator(StorageService storage) {
        this.storage = storage;
    }

    @Override
    public Health health() {
        return storage.disponivel() ? Health.up().build() : Health.down().build();
    }
}
