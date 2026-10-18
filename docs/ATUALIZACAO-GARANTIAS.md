# Garantias da locação

11/10/2026 — detalhe do contrato em Locações.

Novo controle cadastral: sem garantia informada, fiador, seguro-fiança, caução
ou outra garantia. Registra nome do fiador/entidade, referência/apólice, validade,
valor informado, observações e justificativa. Não cadastra esse nome como pessoa
PF/PJ nem verifica identidade, cobertura, documento ou validade jurídica.

A caução exige valor positivo; fiador e seguro exigem o nome correspondente.
Não é comprovante de depósito e não gera cobrança, desconto, repasse ou receita.
Datas vencidas ou de hoje são indicadas no detalhe. Não há alerta externo,
renovação automática ou integração com seguradora nesta entrega.

Cada gravação cria uma revisão; a última é o registro cadastral atual. Informar
ausência de garantia cria outra revisão e preserva o histórico anterior. Não
é inferida ausência de garantia de contratos que ainda não tenham cadastro.
Contratos encerrados têm consulta histórica, sem novas gravações.

O histórico é paginado em dez revisões, com justificativa, data e autor no banco.
O banco serializa revisões por contrato, confere a versão esperada e repete uma
solicitação idêntica sem duplicar. Editar dados após falha troca o identificador;
um conflito exige reabrir o formulário e conferir a revisão atual. RLS restringe
consultas por imobiliária e perfil; gravação ocorre somente pela função protegida.

Migração 012 aplicada e conferida no banco real: tabela e função presentes, RLS
ativa, sem leitura/execução anônima nem atualização direta por authenticated.
Arquivo de instalação preservado em release.local/zimob-garantias-012-20261011.sql.

Validação: 52 testes aprovados, tipos, lint e build passaram. Testes PostgreSQL
verificaram preservação, repetição, conflitos, limites, acesso de outra imobiliária,
negação a corretor e ausência de efeito no cálculo. Os casos ampliados de nome
e justificativa obrigatórios passaram em nova execução direcionada. Não houve
criação de dados fictícios no banco real. O build mantém o aviso anterior de
arquivo principal acima de 500 kB.

Pacote para upload pelo usuário: release.local/zimob-garantias-20261011.zip.

Conferência visual local: abertura do contrato, ausência de registro, formulário, campos de seguro-fiança e exigência de valor positivo para caução. A persistência e revisões foram verificadas nos testes PostgreSQL, não por gravação via navegador neste incremento.

