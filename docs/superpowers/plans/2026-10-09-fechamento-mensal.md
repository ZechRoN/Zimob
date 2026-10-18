# Fechamento mensal e homologação

Objetivo autorizado: homologar a entrega e transformar a prévia mensal em valores
aprovados e preservados, sem boleto, recebimento ou transferência bancária.

- [x] Verificar ambiente real e histórico de migrações antes de atualizar.
- [x] Testes de imutabilidade, conferência desatualizada, repetição e isolamento.
- [x] Fechamento transacional com fotografia dos termos, participantes e itens.
- [x] Tela de conferência, confirmação, consulta e cancelamento justificado.
- [x] Verificação, revisão e pacote para publicação.

Um fechamento vigente por contrato/competência; repetição idêntica retorna o existente.
Conferência usa dados recalculados no servidor e rejeita confirmação desatualizada.
Somente contratos confirmados (ativos ou encerrados com competência válida) podem fechar.
Cancelamento mantém a fotografia e exige motivo; um novo fechamento cria revisão seguinte.
Mudanças de encargos continuam alterando prévias, nunca os fechamentos anteriores.
Valores negativos ficam como saldos a conferir; nenhum título bancário é gerado.
Todos os perfis administrativos existentes (titular/admin/financeiro/Master) podem operar.

Concluído em 10/10/2026: migrações 004–008 aplicadas no Supabase após inspeção;
usuário publicou o frontend, confirmado pelos arquivos do build na página real.
40 testes, tipos, lint e build passaram. Consulte ATUALIZACAO-FECHAMENTO-MENSAL.md.
