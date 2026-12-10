ALTER TABLE marco_rastreabilidade ADD COLUMN operacao_id uuid;
ALTER TABLE marco_rastreabilidade ADD COLUMN operacao_hash varchar(64);
CREATE UNIQUE INDEX idx_marco_operacao ON marco_rastreabilidade(unidade_movel_id, operacao_id)
    WHERE operacao_id IS NOT NULL;
CREATE INDEX idx_unidade_created ON unidade_movel(created_at DESC, id DESC);
CREATE INDEX idx_unidade_ordem_lower ON unidade_movel(lower(ordem_producao));
CREATE INDEX idx_unidade_lote_lower ON unidade_movel(lower(lote_fabricacao));
ALTER TABLE produto ADD COLUMN versao bigint NOT NULL DEFAULT 0;
ALTER TABLE ocorrencia_avaria ADD COLUMN versao bigint NOT NULL DEFAULT 0;
