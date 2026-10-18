# Contratos e prévia mensal

Continuação do plano autorizado pelo usuário. Objetivo: cadastrar contratos e visualizar
o cálculo por competência antes de qualquer cobrança, com encargos limitados à sua vigência.

- [x] Testar vínculos, permissões, transições e cálculo no PostgreSQL.
- [x] Contratos em rascunho/ativo/encerrado, participantes, datas, aluguel e administração.
- [x] Encargos com competência inicial/final, origem/destino e proporcionalidade explícita.
- [x] Tela de cadastro, ativação, encerramento e prévia mensal explicada.
- [x] Verificação, revisão e instruções de instalação.

Regras desta entrega: um locador e um locatário por contrato, valor em reais,
proporção por dias reais do mês (datas inclusivas) ou aluguel integral por mês com ocupação.
O usuário escolhe a regra e vencimento no mês da competência ou no seguinte. Dia inexistente
é ajustado ao último dia do mês. Administração percentual incide somente no aluguel calculado.
Encargos mensais de valor fixo têm início/fim obrigatórios; avulso usa o mesmo mês em ambos.
Transferências entre locatário, locador e imobiliária são discriminadas, sem misturar a
movimentação de terceiros com receita própria. Prévia é calculada no servidor e não gravada
como cobrança. Alterar encargos muda prévias futuras e passadas; auditoria preserva alterações.

Rascunhos podem ser editados; ativação congela os termos. Encerramento é datado, preservando
prévias históricas até a data inclusiva. Aditivos e renovação serão posteriores, assim como
reajuste automático, taxa de locação, isenções, garantias estruturadas, múltiplos beneficiários,
feriados/repasse bancário, documentos de contratos e fechamento financeiro imutável.
Não há presunção sobre taxa de locação 100% ou isenção de 12 meses das referências.

## Validação da entrega

- Teste de cálculo escrito antes da migração falhou por tabela inexistente, depois passou.
- `npm test`: 37 testes aprovados, incluindo proração inclusiva, vigência de IPTU,
  créditos, fevereiro bissexto, centavos/arredondamento, transições, auditoria e isolamento.
- `npm run typecheck`, `npm run lint` e `npm run build`: sucesso.
  Permanece aviso anterior de pacote JavaScript maior que 500 kB.
- Navegador Edge com dados simulados: cadastro com regras explícitas, encargo, atualização
  da prévia, mudança de competência, modal em 390 px, ativação, encerramento e bloqueio
  de corretor; sem erros de execução da página.
- Teste de navegador identificou o formatador de moeda do catálogo sem centavos.
  Foi adicionado formatador específico de locações com duas casas e teste de regressão.
- Revisão independente de código: sem defeitos concretos encontrados no cálculo,
  permissões e transições; a revisão visual foi realizada pelo implementador.
- ZIP de publicação: `release.local/zimob-contratos-previa-20261009.zip`, 151 arquivos,
  com `index.html`/`.htaccess`, sem arquivos de ambiente. Contém somente frontend compilado.
- Instalação e limites: `docs/ATUALIZACAO-CONTRATOS-PREVIA.md`.
- Nenhuma migração remota, publicação, cobrança ou transferência realizada.
