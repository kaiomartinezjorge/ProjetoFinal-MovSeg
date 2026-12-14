package br.com.movseg.config;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import static org.junit.jupiter.api.Assertions.assertEquals;

class LimitesApiFilterTest {
    @Test
    void usaEnderecoEncaminhadoSomenteDoProxyConfigurado() throws Exception {
        var filtro = new LimitesApiFilter("127.0.0.1",
                java.time.Clock.fixed(java.time.Instant.EPOCH, java.time.ZoneOffset.UTC));
        for (int i = 0; i < 31; i++) {
            var req = new MockHttpServletRequest("POST", "/api/v1/auth/login");
            req.setRemoteAddr("192.0.2.1");
            req.addHeader("X-Real-IP", "192.0.2." + (i + 2));
            var res = new MockHttpServletResponse();
            filtro.doFilter(req, res, (r, s) -> {});
            assertEquals(i == 30 ? 429 : 200, res.getStatus());
            req.setRemoteAddr("127.0.0.1");
            res = new MockHttpServletResponse();
            filtro.doFilter(req, res, (r, s) -> {});
            assertEquals(200, res.getStatus());
        }
    }
}
