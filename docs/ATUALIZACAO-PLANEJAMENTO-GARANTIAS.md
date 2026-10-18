# Planejamento das garantias — 11/10/2026

Validade das garantias oferece planejamento em janelas de **30, 60 e 90 dias corridos**, mantendo os filtros de validade vencida e sem validade cadastrada. A consulta inclui hoje e o último dia da janela e combina com tipo de garantia e código completo do contrato.

Trocar a janela reinicia a paginação. Limpar filtros retorna às validades vencidas, elimina tipo e código e restaura a janela padrão de 30 dias. Garantias com data futura mostram quantos dias restam; vencimento hoje e validade vencida mantêm seus avisos.

A data de referência é atualizada a cada minuto e ao recuperar o foco da janela, em Fortaleza. A consulta continua mostrando apenas a última garantia informada de contratos ativos. Não confirma cobertura, não renova seguros e não modifica garantias. Não exige migração nova.

Foram reutilizados e executados os testes de calendário das janelas de 30/60/90 dias e contagem de dias restantes. A nova seleção na tela publicada deverá ser conferida após upload.

Os dois testes de calendário, verificação de tipos, análise do código e geração da versão passaram nesta entrega. Não foi repetida a suíte completa nem conferida a nova seleção no navegador.

Pacote para publicação pelo usuário: `release.local/zimob-planejamento-garantias-20261011.zip`, incluindo melhorias anteriores.
