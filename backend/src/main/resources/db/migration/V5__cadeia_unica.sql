-- Não alterar identificadores já emitidos. Resolver duplicatas legadas antes do deploy.
CREATE UNIQUE INDEX uq_unidade_movel_chain_id ON unidade_movel (chain_id);
