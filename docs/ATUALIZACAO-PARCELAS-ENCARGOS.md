# Cadastro assistido de parcelas mensais

Entrega de 11/10/2026. No detalhe do contrato → Encargos → Novo encargo, a duração pode ser informada por primeira/última competência ou por quantidade de parcelas mensais.

## Uso

Selecione quantidade de parcelas, informe o valor de cada parcela, quem paga, quem recebe, primeira competência e quantidade entre 1 e 120. A última competência é calculada incluindo o primeiro mês. Exemplo: três parcelas a partir de dezembro de 2026 terminam em fevereiro de 2027.

A escolha entre valor integral e proporcional em meses parciais permanece obrigatória. O encargo é uma única regra mensal com início e fim; não são criados registros separados para cada parcela. Editar um encargo existente continua usando primeira e última competência. Exceções de competência e arquivamento mantêm o comportamento anterior.

## Limites

O cadastro não divide um valor total, não gera títulos ou boletos e não confirma recebimento. A prévia aplica os limites de vigência do contrato, encerramento, proporcionalidade e exceções existentes: meses fora da ocupação podem não gerar valor. A quantidade informada descreve competências da regra, não pagamentos realizados. Alterações não modificam fechamentos já aprovados.

## Verificação e publicação

Typecheck, lint, testes e build passaram. Testes de domínio cobrem parcelas inclusivas, mudança de ano, fevereiro, quantidade inválida e limite de ano. Teste PostgreSQL com três parcelas de R$ 100,01 confirmou inclusão em dezembro/janeiro/fevereiro, ausência antes/depois e administração mantida apenas sobre o aluguel.

No navegador local com dados fictícios, foram conferidos os campos, última competência calculada e bloqueio de quantidade zero, sem erros ou avisos no console. Não foi salvo encargo pelo navegador; a persistência e o cálculo foram verificados no teste PostgreSQL.

Não há migração nova. Pacote: `release.local/zimob-parcelas-encargos-20261011.zip`. O usuário fará o upload no cPanel. Inclui as melhorias anteriores de busca em garantias e vencimentos.
