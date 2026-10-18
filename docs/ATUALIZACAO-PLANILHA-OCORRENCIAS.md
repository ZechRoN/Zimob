# Planilha da central de ocorrências

A central permite baixar os atendimentos da página exibida em CSV, com identificador, código do contrato, título, tipo, urgência, situação, responsável e data de retorno.

O arquivo informa a data de referência, número da página, total filtrado, quantidade exportada e filtros aplicados. Quando utilizado, o período personalizado aparece com início e fim. O total filtrado pode ser maior que a quantidade exportada: cada página contém até 15 atendimentos.

A exportação fica indisponível durante o carregamento, com erro, período inválido ou página vazia. Não altera atendimentos nem inclui anexos, mensagens ou histórico. Não exige migração adicional do banco.

O CSV utiliza UTF-8 com marca de codificação, ponto e vírgula e proteção de células que poderiam ser interpretadas como fórmulas. O teste verifica identificação do recorte, período, aspas, caracteres acentuados e neutralização de fórmulas. O download no navegador e a abertura no Excel ainda precisam ser conferidos após a publicação.

Validação desta entrega: teste de exportação, verificação de tipos, lint e build passaram. ZIP conferido com index.html e .htaccess. A suíte completa não foi repetida.

## Exportação de todos os resultados

O botão “Exportar todos os resultados” consulta todas as páginas com os filtros do momento do clique. O limite é de 10.000 ocorrências. O arquivo indica “Todas” na página e registra o total exportado.

As páginas são conferidas por quantidade e identificador. Mudança no total, registros duplicados, resposta incompleta ou falha de consulta interrompem a operação sem baixar um arquivo parcial. As consultas não constituem um retrato transacional: alterações que preservem o total e não dupliquem identificadores podem ocorrer durante a coleta. Para conferência operacional, evite editar atendimentos enquanto exporta.

A exportação de fechamentos mantém páginas de 20 contratos; ocorrências usam páginas de 15. Os testes cobrem ambos os tamanhos, ordem de coleta, alteração no total, duplicação e identificação da exportação completa.

Validação da exportação completa: cinco testes passaram, incluindo regressão dos fechamentos; tipos, lint e build passaram. Pacote conferido. Download na interface e abertura no Excel pendentes após publicação.
