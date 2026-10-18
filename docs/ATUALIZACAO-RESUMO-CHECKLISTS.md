# Progresso das tarefas na central

11/10/2026 — continuação dos checklists, pronta localmente após verificações.

A Central de ocorrências agora mostra, em cada atendimento, quantas tarefas ativas
foram concluídas, quantas estão pendentes e uma barra azul de progresso. São
exibidas até três próximas tarefas pendentes, pela ordem de cadastro. Quando
existem mais, a quantidade restante aparece com orientação para abrir o atendimento.

Sem tarefas ativas é diferente de todos os itens ativos concluídos. Nenhum dos
dois estados encerra a ocorrência ou altera sua aprovação, crédito ou cálculo.
Tarefas arquivadas não entram no resumo. Alterações feitas dentro do atendimento
recarregam os resumos da central, inclusive após uma falha de resposta para
permitir conferir se o servidor recebeu a alteração.

A consulta é limitada à imobiliária e aos atendimentos da página atual. São no
máximo 15 ocorrências, cada uma com até 50 tarefas ativas. O total recebido é
conferido com o total da consulta: uma resposta incompleta não vira progresso
falso. Falhas aparecem no espaço do checklist, mantendo a lista de ocorrências
e o acesso ao atendimento. Recarregar checklists permite tentar novamente.

## Instalação

Não há migração nova nesta continuação, mas a migração 011 de checklists permanece
obrigatória e ainda não foi aplicada nesta instalação. O SQL anterior
release.local/zimob-checklists-011-20261011.sql deve ser aplicado uma única vez,
após conferir que public.rental_occurrence_task ainda não existe.

O novo ZIP inclui central e checklists anteriores; o usuário faz o upload no
cPanel, extraindo os arquivos na raiz do subdomínio com .htaccess. Depois de
aplicar 011, conferir a central em ambiente de homologação antes do uso real.

## Verificações

Testes do resumo verificam isolamento dos agrupamentos, exclusão de arquivadas,
ausência de checklist, conclusão total, limite de três próximos títulos e
contagem de 50 pendências. Revisão independente não encontrou defeitos importantes.

Homologação visual fictícia confirmou 1 de 3 tarefas, lista de próximas tarefas,
um atendimento com todos os itens concluídos e atualização para 2 de 3 ao concluir
uma tarefa no detalhe. A situação da ocorrência permaneceu intacta. Erros e
truncamento foram revisados no código, sem simulação visual nesta entrega.
Nenhum registro fictício foi enviado ao Supabase real.

Validação final: 47 testes passaram; checagem de tipos, lint e build concluídos.
O build mantém o aviso de tamanho do pacote principal acima de 500 kB.
Pacote: release.local/zimob-central-checklists-20261011.zip.
