# Fechamento mensal — 10/10/2026

## Entrega

Em Locações → Abrir contrato, escolha a competência e use **Conferir e fechar
competência**. A conferência apresenta participantes, imóvel, vencimento e todos os
itens calculados pelo servidor. A confirmação preserva esses valores em uma revisão.

O fechamento rejeita conferências desatualizadas e competências fora da vigência.
Contratos em rascunho não podem fechar. Repetir a mesma confirmação não duplica o
registro. Alterações posteriores nos encargos recalculam a prévia, mas não alteram
os valores aprovados. Cancelar exige motivo e mantém o histórico; uma nova aprovação
cria outra revisão. Apenas uma revisão pode estar vigente em cada competência.

O fechamento não emite boleto, registra recebimento, transfere dinheiro ou envia
mensagens. Integrações bancárias, repasses executados, notas fiscais, reajustes e
aditivos continuam sendo etapas futuras.

## Instalação realizada

O banco real foi inspecionado antes da atualização. Existia a base inicial, sem as
tabelas dos novos módulos e sem histórico em supabase_migrations.schema_migrations.
As migrações 202610090004 até 202610090008 foram aplicadas juntas em transação no
projeto kfobwttzodrmfuutuxhk. Não reaplicar esse lote: conferir o estado do banco e
usar migrações incrementais em entregas posteriores.

A instalação remove privilégios padrão excessivos antes de conceder as operações
necessárias aos cadastros. As nove tabelas novas foram verificadas no banco real:
RLS habilitada, sem leitura anônima e sem TRUNCATE para authenticated.

O usuário publicou o pacote release.local/zimob-fechamento-20261010.zip na HostGator.
A página pública foi recarregada e confirmou os mesmos arquivos do build validado:
index-CjW89UH7.js e index-27pqweW7.css. Locações carregou sem aviso de migração ausente.
Nenhum contrato fictício foi salvo no ambiente real.

## Validação

- 40 testes passaram, incluindo cálculos, isolamento entre imobiliárias,
  conferência desatualizada, imutabilidade, repetição e revisão após cancelamento.
- Verificação de tipos, lint e build concluídos sem erros.
- No navegador local com dados fictícios: aprovação da revisão 1, cancelamento
  justificado e aprovação da revisão 2, preservando o histórico.
- Em produção: versão publicada e listagem de Locações verificadas após migração.
- Testes locais de banco usam PGlite; o ensaio visual usa API simulada. Não foi
  realizado fechamento de contrato real nem ensaio com duas sessões concorrentes.

O build mantém o aviso já existente sobre um arquivo JavaScript maior que 500 kB.
