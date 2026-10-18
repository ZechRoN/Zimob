# Busca nos vencimentos de contratos

Em Locações → Vencimentos de contratos, a equipe pode pesquisar o código completo de um contrato dentro do período selecionado.

- O código é aplicado ao clicar em Buscar contrato ou pressionar Enter. Espaços nas extremidades são removidos; a comparação é exata e diferencia maiúsculas de minúsculas.
- O código aplicado permanece visível. Editar o campo sem enviar não altera a consulta atual.
- A pesquisa ocorre no banco, antes da paginação, com a imobiliária atual, situação ativa e período selecionado. A contagem considera todos os resultados.
- Aplicar a busca ou trocar o período retorna à primeira página.
- Limpar filtros remove o código e retorna ao período Até 30 dias.
- Nenhum resultado indica que não há contrato ativo correspondente aos filtros; não comprova ausência de um contrato fora desse período ou com outra situação.

Não exige migração adicional. O upload no cPanel será realizado pelo usuário. Esta entrega não renova ou encerra contratos automaticamente.

Verificação: typecheck, lint, build e teste de limites de datas da agenda. Não houve conferência visual no navegador nesta entrega.

Todas essas verificações passaram. Pacote pronto: `release.local/zimob-busca-vencimentos-20261011.zip`, com as melhorias anteriores de garantias incluídas.
