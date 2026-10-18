# Ocorrências de manutenção — implementação

Objetivo: iniciar as fases aprovadas com atendimento dentro do contrato, responsável,
prazo, mensagens, orçamento, aprovação e conclusão/reabertura. Execução nesta conversa.

Arquitetura: tabelas privadas por imobiliária; alterações por RPC transacional com
controle de versão; mensagens e mudanças preservadas. UI dentro de Locações.

- [x] Testar vínculo, permissões, aprovação, conclusão, reabertura e edição concorrente.
- [x] Criar migração 009 com ocorrências, histórico e RPCs restritas.
- [x] Criar tipos e telas de abertura, acompanhamento e atualização dentro do contrato.
- [x] Verificar testes, tipos, lint, build e revisar alterações.
- [x] Documentar instalação e gerar pacote da primeira entrega.

Regras: owner/admin/financeiro/Master; nenhum acesso por outra imobiliária, corretor ou
anônimo. Criar somente para contrato ativo ou encerrado. Status aberto, análise,
aguardando proprietário, aguardando orçamento, aprovado, agendado, em execução,
concluído. Aprovar exige custo estimado e quem assume o custo. Concluir e reabrir
exigem explicação no histórico. Aprovação registrada pelo servidor. Correção de
orçamento/responsabilidade invalida aprovação anterior. Histórico não pode ser apagado.

Esta entrega não cria crédito nem pagamento. Anexos privados, central global e crédito
vinculado ao aluguel entram nas próximas entregas do mesmo plano aprovado.
