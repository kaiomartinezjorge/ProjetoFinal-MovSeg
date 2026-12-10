CREATE TABLE unidade_acesso (
    unidade_id uuid NOT NULL REFERENCES unidade_movel(id) ON DELETE CASCADE,
    usuario_id uuid NOT NULL REFERENCES usuario(id),
    PRIMARY KEY (unidade_id, usuario_id)
);
CREATE INDEX idx_unidade_acesso_usuario ON unidade_acesso(usuario_id, unidade_id);

CREATE TABLE sessao_usuario (
    id uuid PRIMARY KEY,
    usuario_id uuid NOT NULL REFERENCES usuario(id),
    refresh_hash varchar(64) NOT NULL,
    expira_em timestamptz NOT NULL
);
CREATE INDEX idx_sessao_usuario ON sessao_usuario(usuario_id);
CREATE INDEX idx_sessao_expiracao ON sessao_usuario(expira_em);
