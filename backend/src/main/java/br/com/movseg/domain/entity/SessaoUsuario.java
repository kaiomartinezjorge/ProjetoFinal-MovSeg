package br.com.movseg.domain.entity;

import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "sessao_usuario")
public class SessaoUsuario {
    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "usuario_id", nullable = false)
    private Usuario usuario;

    @Column(name = "refresh_hash", length = 64, nullable = false)
    private String refreshHash;

    @Column(name = "expira_em", nullable = false)
    private Instant expiraEm;

    protected SessaoUsuario() {}

    public SessaoUsuario(Usuario usuario, Instant expiraEm) {
        this.id = UUID.randomUUID();
        this.usuario = usuario;
        this.expiraEm = expiraEm;
    }

    public UUID getId() { return id; }
    public Usuario getUsuario() { return usuario; }
    public String getRefreshHash() { return refreshHash; }
    public void setRefreshHash(String refreshHash) { this.refreshHash = refreshHash; }
    public Instant getExpiraEm() { return expiraEm; }
}
