# Demonstrativo mensal do fechamento

11/10/2026 — continuação da operação mensal assistida.

Em Locações, abrir o contrato, selecionar a competência, consultar os valores
aprovados e usar Baixar demonstrativo mensal. O arquivo HTML pode ser aberto
no navegador e impresso ou salvo em PDF pelo comando Imprimir.

O demonstrativo apresenta contrato, imóvel, participantes, competência,
vencimento, dias calculados, composição dos itens com devedor e credor,
base de cálculo e totais. Os créditos de reparo aprovados no fechamento
aparecem como os demais itens; centavos e valores negativos são preservados.

Os valores vêm exclusivamente da fotografia preservada do fechamento. Não há
consulta à prévia atual nem recálculo. Antes do download, o sistema consulta
novamente o registro com imobiliária, contrato e identificador. Falha interrompe
o download. Revisão, aprovação e identificador permitem conferir a origem.
Se cancelado, o arquivo apresenta essa situação, data e motivo. O arquivo
baixado não se atualiza depois; baixar novamente para conferir situação atual.

Este documento não comprova pagamento ou repasse e não substitui boleto ou
nota fiscal. Não há envio automático, armazenamento adicional ou alteração
financeira. O HTML não carrega imagens, scripts, fontes ou serviços externos;
conteúdo dos cadastros é escapado para não ser interpretado como marcação.

Não há migração nova. O pacote release.local/zimob-demonstrativo-mensal-20261011.zip
inclui as melhorias anteriores, com upload pelo usuário no cPanel. A migração
011 continua pendente para os checklists.

Verificações: 50 testes passaram, incluindo centavos, conteúdo escapado,
revisão e identificação de cancelamento. Homologação com registros fictícios
confirmou o botão, consulta do registro, download e apresentação do HTML no
navegador. Não houve envio de dados fictícios ao Supabase real.
O build passou, mantendo o aviso anterior do pacote principal acima de 500 kB.
