# Consulta dos fechamentos da carteira

11/10/2026 — nova visão em Locações, Fechamentos mensais.

A equipe filtra por competência e situação: aprovados, cancelados ou todas as
revisões. São mostrados vinte registros por página, ordenados pela aprovação.
Cada cartão apresenta código do contrato preservado, revisão, imóvel, locador,
locatário, vencimento, data de aprovação e totais. Abrir Consultar itens mostra
devedor, credor, base e valores da revisão. Cancelados mostram data e motivo.

Valores vêm dos fechamentos preservados, sem recálculo pela prévia atual. Os
registros contam revisões, não contratos: cancelados não devem ser somados a
aprovados como cobrança vigente. Aprovação não comprova pagamento ou repasse.
Não são apresentados totais da carteira calculados apenas sobre a página atual.

A consulta mantém o filtro de imobiliária e as permissões existentes. Falhas de
consulta ou contagem ausente mostram erro. Paginação volta ao limite disponível
se o total diminuir. Fechar ou cancelar uma competência atualiza a consulta da
carteira, inclusive para conferir alterações após falha de resposta.

O demonstrativo continua disponível no detalhe do contrato e do fechamento.
Esta central é somente de consulta: não altera valores, fecha competências em
lote nem registra recebimento, repasse ou envio.

Publicação pelo usuário: release.local/zimob-central-fechamentos-20261011.zip.
Inclui as melhorias anteriores. Não há migração nova; a 011 dos checklists
continua pendente na instalação real.

Tipos, lint e 50 testes passaram. Homologação visual fictícia confirmou aprovados,
cancelados com motivo, todas as revisões, itens detalhados e mudança pelo controle
de competência para período sem registros. Nenhum dado foi criado no banco real.
Paginação e falhas foram conferidas no código, sem simulação visual nesta entrega.
Build concluído com o aviso anterior de pacote principal acima de 500 kB.
Pacote conferido com index.html e .htaccess, sem configurações fictícias.
