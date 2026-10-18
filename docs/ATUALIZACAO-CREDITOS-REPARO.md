# Comprovantes e crédito de reparo

Entrega desenvolvida em 10/10/2026. Após o usuário informar o upload no cPanel,
as migrações 009 e 010 foram aplicadas em transação no Supabase real. A consulta
prévia confirmou que ambas estavam ausentes e o fechamento mensal já existia.
Verificação posterior confirmou as três tabelas novas, funções de criação e
cancelamento, RLS habilitada, ausência de leitura anônima e de TRUNCATE para
usuários autenticados. Não foram criados registros fictícios no banco real.

## Como usar

1. Locações → Abrir contrato → Acompanhar ocorrência.
2. Registre o orçamento, quem assume o custo e a autorização. Conclua o atendimento
   quando o serviço estiver realizado. Uma mudança de orçamento exige nova aprovação.
3. Em Fotos e comprovantes privados, envie recibos e fotos em PDF, JPEG, PNG ou WebP
   até 10 MB. O acesso permanece restrito à administração e ao financeiro.
4. Para reparo pago pelo inquilino, informe a competência aberta, valor, comprovante
   recebido e justificativa de autorização em Crédito de reparo no aluguel.
5. Confira a prévia mensal e aprove o fechamento apenas após revisar os valores.

Exemplo: aluguel de R$ 1.000, administração de 6% e reparo de R$ 150 assumido pelo
proprietário resultam em R$ 850 para o inquilino, R$ 790 de repasse estimado e R$ 60
para a imobiliária. Quando a imobiliária assume o reparo, seu saldo diminui em vez
do repasse do proprietário. Valores negativos precisam de conferência posterior.

## Proteções e limites

O servidor exige ocorrência concluída, orçamento aprovado, custo assumido pelo
proprietário ou imobiliária, confirmação de pagamento pelo inquilino e comprovante
ativo da mesma ocorrência. O valor deve ser positivo e não exceder o orçamento.
Há um crédito vigente por ocorrência, com prevenção de lançamento duplicado.
Esta entrega não parcela créditos nem controla reembolso parcial restante.

O crédito guarda os dados da aprovação e do documento. Alterações posteriores e
arquivamento do comprovante não modificam o crédito ou o fechamento aprovado.
Cancelar exige motivo e preserva o registro. Meses fechados bloqueiam novos créditos
e cancelamentos: revise e cancele o fechamento primeiro, quando autorizado.

Anexos não são públicos, não são sobrescritos e os envios pendentes podem ser
recuperados. Vídeos, portal externo, mensagens automáticas, central global e
pagamentos/boletos continuam em etapas futuras. Registrar crédito não transfere
dinheiro nem envia mensagens ao proprietário ou inquilino.

## Instalação

O frontend e o SQL são separados. Antes de publicar, confira no Supabase:

```sql
select to_regclass('public.rental_occurrence') as ocorrencias,
       to_regclass('public.rental_repair_credit') as creditos;
```

- Se ambos forem nulos e o banco já tiver 004–008: use o arquivo SQL 009-010.
- Se ocorrências existir e créditos for nulo: use somente o SQL 010.
- Se créditos já existir: não repita a migração; confira a instalação existente.

Os arquivos SQL são transacionais. Não execute ambos. Não reaplique 001–008.
Após o SQL, envie e extraia o ZIP na raiz do subdomínio Zimob, incluindo .htaccess.
O upload no cPanel será realizado pelo usuário, conforme preferência registrada.

## Verificações

42 testes da suíte passaram. O teste de reparo também foi ampliado e passou com
custo da imobiliária, aprovação desatualizada e comprovante de outra ocorrência.
Revisão independente verificou cálculo, proteção do fechamento e isolamento.
Homologação visual local verificou envio privado, escolha do comprovante, registro
de R$ 150 e atualização automática dos totais para R$ 850 / R$ 790 / R$ 60.
Os dados desse teste são fictícios e não foram enviados ao banco real.

Verificação de tipos, lint e build passaram. Permanece o aviso anterior de arquivo
JavaScript maior que 500 kB. Pacote: release.local/zimob-reparos-20261010.zip.
SQLs alternativos: release.local/zimob-reparos-009-010-20261010.sql e
release.local/zimob-reparos-010-20261010.sql. O pacote foi conferido com index.html,
.htaccess e configuração do Supabase real, sem endereço de homologação.
