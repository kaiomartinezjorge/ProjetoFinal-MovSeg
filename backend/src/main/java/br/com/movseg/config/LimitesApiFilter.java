package br.com.movseg.config;

import br.com.movseg.domain.entity.Usuario;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.MDC;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Clock;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Semaphore;

final class LimitesApiFilter extends OncePerRequestFilter {
    private final Map<String, Integer> contadores = new HashMap<>();
    private final Semaphore uploads = new Semaphore(4);
    private long minuto;
    private final String proxyConfiavel;
    private final Clock relogio;

    LimitesApiFilter(String proxyConfiavel) {
        this(proxyConfiavel, Clock.systemUTC());
    }

    LimitesApiFilter(String proxyConfiavel, Clock relogio) {
        this.proxyConfiavel = proxyConfiavel;
        this.relogio = relogio;
    }

    private String origem(HttpServletRequest request) {
        String origem = request.getRemoteAddr();
        if (!proxyConfiavel.isBlank() && proxyConfiavel.equals(origem)) {
            String ip = request.getHeader("X-Real-IP");
            if (ip != null && (ip.matches("[0-9.]{7,15}") || (ip.contains(":") && ip.matches("[0-9A-Fa-f:.]{2,45}")))) {
                try {
                    return java.net.InetAddress.getByName(ip).getHostAddress();
                } catch (java.net.UnknownHostException ignored) {
                    // Endereço inválido compartilha a cota do proxy.
                }
            }
        }
        return origem;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String caminho = request.getRequestURI();
        String chave = origem(request);
        boolean upload = "POST".equals(request.getMethod())
                && (caminho.endsWith("/marcos-com-evidencias") || caminho.endsWith("/evidencias")
                        || caminho.endsWith("/verificar-evidencias"));
        int limite = 0;
        if (caminho.equals("/api/v1/auth/login")) {
            chave = "login:" + chave;
            limite = 30;
        } else if (caminho.equals("/api/v1/auth/refresh")) {
            chave = "refresh:" + chave;
            limite = 120;
        } else if (caminho.startsWith("/api/v1/publico/rastreio/")) {
            chave = "rastreio:" + chave;
            limite = 120;
        } else if (caminho.equals("/api/v1/dashboard/metricas")) {
            var auth = SecurityContextHolder.getContext().getAuthentication();
            chave = "metricas:" + (auth != null && auth.getPrincipal() instanceof Usuario usuario ? usuario.getId() : chave);
            limite = 60;
        } else if (upload) {
            var auth = SecurityContextHolder.getContext().getAuthentication();
            chave = "upload:" + (auth != null && auth.getPrincipal() instanceof Usuario usuario ? usuario.getId() : chave);
            limite = 15;
        }
        String requestId = UUID.randomUUID().toString();
        response.setHeader("X-Request-Id", requestId);
        try (var ignored = MDC.putCloseable("requestId", requestId)) {
            if ((limite > 0 && !permitir(chave, limite)) || (upload && !uploads.tryAcquire())) {
                response.setStatus(429);
                response.setHeader("Retry-After", "60");
                response.setCharacterEncoding("UTF-8");
                response.setContentType("application/json");
                response.getWriter().write("{\"erro\":\"Limite temporário atingido. Tente novamente em instantes.\"}");
                return;
            }
            try {
                chain.doFilter(request, response);
            } finally {
                if (upload) uploads.release();
            }
        }
    }

    private synchronized boolean permitir(String chave, int limite) {
        long agora = relogio.instant().getEpochSecond() / 60;
        if (minuto != agora) {
            contadores.clear();
            minuto = agora;
        }
        if (contadores.size() >= 10_000 && !contadores.containsKey(chave)) return false;
        return contadores.merge(chave, 1, Integer::sum) <= limite;
    }
}
