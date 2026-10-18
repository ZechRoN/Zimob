# Exportação dos fechamentos pendentes — 11/10/2026

Na fila de fechamentos pendentes, **Exportar página para planilha** baixa um CSV da página exibida, com até 20 contratos. O arquivo informa competência, página, total filtrado, código e situação aplicados. Inclui código do contrato, situação atual, imóvel, locador, locatário e aluguel contratual.

Não exporta a carteira inteira nem recalcula valores da competência. É um retrato da consulta exibida; pode ficar desatualizado depois de novas aprovações ou alterações. Não comprova recebimento ou repasse. O botão fica indisponível durante atualização e quando a página está vazia; não aparece no estado de erro.

O formato usa ponto e vírgula, centavos com vírgula e UTF-8 com marcador para preservar acentos na abertura em planilhas. Aspas e quebras de linha são escapadas. Textos que parecem fórmulas são neutralizados. O arquivo permanece sob responsabilidade de quem o baixa e contém apenas os dados já disponíveis na consulta autorizada.

O teste verifica contexto, centavos, acentos, separadores, aspas, quebras de linha e neutralização de fórmulas. Não é necessária nova migração.

Teste do exportador, verificação de tipos, análise do código e geração da versão passaram. O download pelo navegador e a abertura em Excel não foram conferidos nesta entrega.

Pacote para upload pelo usuário: `release.local/zimob-exportacao-pendencias-20261011.zip`. Inclui melhorias anteriores.
