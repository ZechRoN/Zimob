# Contratos e prévia mensal de locações

09/10/2026 — implementação local, sem alteração em produção.

## Como usar

1. Cadastre as pessoas em **Pessoas**, com papéis de locador/proprietário e locatário.
2. Em **Locações → Novo contrato**, selecione imóvel e participantes, informe código,
   início/fim, aluguel, administração, dia/mês de vencimento e regra para meses parciais.
3. Salve o rascunho. Confira os participantes e a prévia na competência desejada.
4. Inclua encargos, com quem paga/recebe, primeira e última competência. Para avulso,
   use a mesma competência nos dois campos. O valor informado é **mensal**, não o total
   a ser dividido entre parcelas.
5. Ative após conferir. Os termos ficam congelados. Encerrar exige o último dia inclusivo
   da locação; a operação preserva o histórico e não pode ser desfeita nesta versão.

A listagem possui busca por código, filtro por situação e paginação. Seletores de imóvel
e participantes pesquisam no servidor e mostram até 30 resultados por busca.

## Regras de cálculo explícitas

- **Dias reais:** aluguel mensal × dias do contrato na competência ÷ dias reais do mês.
  Início e último dia são inclusivos. Exemplo: R$ 3.100 a partir de 16/01/2026 corresponde
  a 16/31 dias = R$ 1.600 em janeiro.
- **Integral:** cobra o aluguel inteiro em qualquer competência com ao menos um dia
  no período contratual. A escolha é obrigatória; o sistema não presume a regra do cliente.
- Administração percentual sobre o aluguel já calculado. No exemplo anterior, 6% = R$ 96.
  Encargos não entram nessa base.
- Cada encargo tem sua própria escolha: integral ou proporcional aos dias reais,
  independentemente da regra do aluguel. Fora de sua vigência ele não entra na prévia.
- Vencimento pode ficar na própria competência ou no mês seguinte. Dia 31 em fevereiro
  é ajustado para 28/29. Não há ajuste por feriados ou dias úteis nesta entrega.
- Valores são calculados no PostgreSQL com precisão decimal e arredondados a duas
  casas decimais por item, antes de totalizar. As telas preservam a exibição dos centavos.
- A prévia discrimina fluxos entre locatário, locador e imobiliária. Créditos podem produzir
  totais negativos; a tela explica que isso representa crédito ou saldo a cobrir.
- Competência fora do período contratual não calcula aluguel nem encargos. Contratos
  encerrados continuam permitindo consultar competências anteriores ao encerramento.

## Histórico e limites

Esta é uma **prévia recalculável**, não uma cobrança fechada. Alterar/arquivar um encargo
altera também as simulações históricas abrangidas. Todas as mudanças são auditadas no banco.
Não há emissão de boleto, baixa de pagamento, lançamento em receitas/custos, repasse,
retenção tributária, envio de mensagem ou NFS-e.

Um contrato vincula um imóvel, um locador e um locatário. Ainda não inclui múltiplos
participantes/beneficiários, conta de repasse, garantia estruturada, taxa de locação,
isenções, reajustes, aditivos, renovação ou documentos vinculados diretamente ao contrato.
Documentos privados de pessoas/imóveis continuam disponíveis nos módulos anteriores.

O status ativo significa que os termos foram confirmados, não que a competência consultada
esteja dentro da vigência. O cálculo sempre verifica as datas. Não há bloqueio automático
de contratos sobrepostos do mesmo imóvel; conferir duplicidades na implantação da carteira.

## Permissões e instalação

Somente Master, titular, administrador e financeiro acessam contratos, encargos e prévias.
O banco verifica a imobiliária de cada vínculo e bloqueia usuários de outras empresas,
corretores/captadores e empresas suspensas, mantendo o acesso administrativo do Master.
Pessoas arquivadas não podem ser usadas para novos contratos ou ativação de rascunhos.

Aplicar, uma vez e em transação, `supabase/migrations/202610090006_rental_contracts.sql`,
**após as migrações anteriores até 005**. Somente depois publicar o frontend compilado.
O pacote ZIP contém `dist`, incluindo `.htaccess`; SQL é aplicado separadamente.

Homologar com dados de teste no Supabase: cadastro, seleção de participantes, ativação,
encargo de IPTU com início futuro, competência parcial, fevereiro bissexto, crédito,
encerramento e acesso negado entre empresas. Os testes locais usam PGlite e navegador
com respostas simuladas; não substituem esta conferência no ambiente remoto.

Próxima evolução: regras e exceções por competência, termos versionados por aditivo,
beneficiários e fechamento de cobranças com valores congelados. Só então integrar emissão,
conciliação e repasse sobre os valores aprovados.
