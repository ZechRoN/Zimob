# Exportação completa das pendências — 11/10/2026

O botão **Exportar todos os resultados** coleta todas as páginas autorizadas da consulta para a competência, código e situação selecionados ao clicar. O CSV identifica o alcance completo e inclui os mesmos campos da exportação de página. O limite por arquivo é de 10.000 contratos. A exportação de página permanece disponível.

Cada página é consultada novamente no banco, com as permissões existentes. A coleta verifica contagem constante, quantidade esperada em cada página e ausência de registros repetidos. Falha de consulta ou inconsistência interrompe a exportação sem gerar arquivo parcial. Nenhum fechamento é aprovado ou modificado.

Não é um relatório congelado por transação: alterações simultâneas que preservam contagem, quantidade por página e identidades podem não ser detectadas. O arquivo representa as consultas realizadas durante a coleta. Ele não comprova recebimento nem repasse e informa aluguel contratual, não valor calculado da competência.

Testes cobrem múltiplas páginas, ordem, alteração da contagem, duplicação, página incompleta, lista vazia, limite e identificação de exportação completa no CSV. Não exige migração nova. Abertura em Excel e download no navegador ainda devem ser conferidos após publicação.

Pacote para upload pelo usuário: `release.local/zimob-exportacao-completa-20261011.zip`, incluindo melhorias anteriores.

Os dois testes afetados, verificação de tipos, análise do código e geração da versão passaram nesta entrega.
