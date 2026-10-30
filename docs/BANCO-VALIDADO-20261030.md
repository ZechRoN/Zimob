# Implantação do banco — 30/10/2026

Projeto: `kfobwttzodrmfuutuxhk` (Zimob).

## Correção do diagnóstico inicial

Durante a retomada/restauração do projeto, o editor lateral retornou zero tabelas em `public` e `private`. Esse resultado foi interpretado indevidamente como ausência da base. Pelo editor SQL principal, com origem Database, foram encontradas 35 tabelas públicas e uma privada antes da atualização. Não houve recriação de base, restauração adicional nem exclusão de cadastros.

## Aplicação

A consulta prévia confirmou as quatro alterações ausentes. O pacote foi executado em transação no editor principal e concluído com confirmação da tabela de pagamentos e da função de linha do tempo.

- `20261030162138_rental_first_month_fees.sql`
- `20261030164908_rental_cash_ledger.sql`
- `20261030165154_automatic_registry_codes.sql`
- `20261030172155_occurrence_unified_timeline.sql`

Não reaplicar o arquivo único de 30/10; ele não é idempotente.

## Verificação real

Consulta ao catálogo confirmou a coluna da primeira locação, RLS habilitada nos pagamentos, ausência de SELECT anônimo, bloqueio de UPDATE e DELETE para usuários comuns e ausência de permissão anônima para a linha do tempo. As seis verificações retornaram verdadeiro.

Evidência local: `tmp/banco-validado-20261030.png`.

O frontend está pronto em `release.local/zimob-ocorrencias-unificadas-20261030.zip`. O upload no cPanel permanece a cargo do usuário. O teste das telas publicadas deve ocorrer depois desse upload; não foi realizado com uma sessão autenticada de imobiliária nesta implantação.

Integração bancária, cobrança automática e NFS-e continuam dependendo de seus conectores e credenciais próprios; esta atualização não representa emissão fiscal nem transação bancária.
