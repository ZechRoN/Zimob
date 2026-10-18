# Central de validade das garantias

Entrega de 11/10/2026. Em Locações, a visão **Validade das garantias** reúne o último registro de garantia de cada contrato ativo.

## Funcionamento

- Validade vencida: datas anteriores ao dia atual de Fortaleza.
- Até 30 dias: inclui hoje e o trigésimo dia seguinte, com identificação de vencimento hoje.
- Sem validade cadastrada: último registro com data ausente.
- Cartões com contrato, imóvel, locador, locatário, tipo, entidade, referência, revisão e validade. A abertura consulta novamente o contrato dentro da imobiliária atual.
- Paginação de 20 registros com contagem completa. Falhas de consulta aparecem como erro, sem simular lista vazia.
- Revisões substituídas, registros sem garantia, rascunhos e contratos encerrados ficam fora da central. Alterações de garantia ou situação atualizam a consulta.

## Banco e verificação

A migração `202610110013_guarantee_current.sql` foi aplicada no Supabase real em 11/10/2026. A consulta preserva as políticas de acesso das tabelas de origem (`security_invoker=true`). Foi confirmada ausência de leitura anônima e de atualização direta pelo perfil autenticado.

Typecheck, lint, testes e build passaram. O teste PostgreSQL verifica substituição de revisão, ausência de data, registro sem garantia, exclusão de rascunho e isolamento por imobiliária e perfil. Na homologação local, foram conferidos os três filtros, o indicador de vencimento hoje e a abertura do contrato pelo alerta, usando dados fictícios.

## Publicação e limites

Pacote: `release.local/zimob-central-garantias-20261011.zip`. O upload no cPanel fica com o usuário. A atualização do banco está aplicada; a nova tela depende desse upload.

A central é um controle cadastral: não confirma cobertura de seguro ou validade jurídica, não envia mensagens automáticas e não modifica aluguel, cobranças ou repasses.
