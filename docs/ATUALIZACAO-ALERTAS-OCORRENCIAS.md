# Alertas de urgência e falta de retorno

11/10/2026 — continuação da central de ocorrências.

Dois novos indicadores consideram os atendimentos não concluídos de toda a
imobiliária: urgentes em andamento e sem data de retorno. Um atendimento pode
entrar em mais de um indicador, por exemplo urgente e atrasado; os números
não devem ser somados como um total de atendimentos.

Clicar em um indicador limpa os filtros anteriores, volta à primeira página e
abre a seleção correspondente. O alerta de urgentes seleciona prioridade Urgente
e Em andamento; o de falta de retorno seleciona Sem retorno definido.
Concluídos ficam fora dos dois alertas, mesmo sem data de retorno.

Os totais usam consultas restritas à imobiliária, com contagem exata no servidor,
independentes da página exibida. Uma contagem ausente gera aviso de falha em vez
de aparecer como zero. Não há alteração de ocorrência, envio ou efeito financeiro.

Não há migração nova. A migração 011 continua necessária para os checklists.
O usuário publica release.local/zimob-alertas-ocorrencias-20261011.zip pelo cPanel.
Esse pacote reúne também os filtros por contrato e resumos de checklist anteriores.

Verificações: tipos, lint e 47 testes passaram. Homologação visual com dados
fictícios confirmou seleção dos urgentes, limpeza das buscas ao clicar no alerta,
exclusão dos concluídos sem retorno, busca por contrato existente e inexistente
e limpeza dos filtros. Nenhum dado fictício foi enviado ao Supabase real.
Build concluído, com o aviso anterior de pacote principal acima de 500 kB.
ZIP conferido com 150 arquivos, index.html e .htaccess; sem configuração fictícia.
