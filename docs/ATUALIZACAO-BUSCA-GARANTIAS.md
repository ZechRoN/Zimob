# Busca de garantias por contrato e tipo

Em Locações → Validade das garantias, é possível combinar o período com o tipo de garantia e o código completo do contrato.

- Tipos: fiador, seguro-fiança, caução e outras garantias, conforme os rótulos do cadastro.
- A busca por código é exata e respeita maiúsculas e minúsculas. Digitar prepara a busca; clicar em Buscar contrato ou pressionar Enter aplica o código, após remover espaços nas extremidades.
- O código aplicado permanece visível abaixo do formulário. Alterar o texto sem enviar não muda o filtro em uso.
- Filtros consultam a carteira no banco antes da paginação e preservam a contagem completa. Mudanças retornam à primeira página.
- Limpar filtros remove o código e tipo e retorna a Validade vencida.
- Cada consulta continua restrita à imobiliária atual e às permissões existentes.

Não há nova migração. A migração 013, já instalada, atende esta entrega. O pacote de publicação inclui a central anterior e estes filtros.

Verificação: testes PostgreSQL cobrem combinação de código, tipo, empresa e intervalo de datas, tipo divergente, diferença de maiúsculas e código parcial. Não houve conferência visual no navegador nesta entrega.

Typecheck, lint, os 53 testes e o build passaram. Pacote pronto: `release.local/zimob-busca-garantias-20261011.zip`, incluindo `index.html` e `.htaccess`. O upload no cPanel será realizado pelo usuário.
