# Central de ocorrências

11/10/2026 — entrega local pronta para publicação após verificação.

## Operação

Em Locações, selecione Central de ocorrências. A carteira inteira da imobiliária
aparece em uma lista paginada, ordenada pelo próximo retorno e com datas em
Fortaleza. Os indicadores mostram atendimentos em andamento, retornos atrasados
e retornos de hoje. Clicar em um indicador abre sua composição, limpando os
demais filtros. As ocorrências concluídas não entram nesses indicadores.

Filtre por título, responsável, prazo, situação, urgência e tipo. Para consultar
concluídas, use a situação Concluída ou o prazo Todos, incluindo concluídos.
Os indicadores abrangem a carteira; os filtros afetam apenas a lista.

Abrir atendimento consulta novamente o contrato e a ocorrência, com os dados
atuais, e leva diretamente ao histórico, atualização, anexos privados e crédito.
Alterações de prazo ou situação atualizam os indicadores e a lista. A paginação
volta para uma página válida caso a quantidade de resultados diminua.

Permissões permanecem as mesmas de Locações: Master, titular, administrador e
financeiro. As consultas continuam protegidas no banco por imobiliária.

## Publicação e limites

Não há nova migração SQL nesta entrega. O banco precisa ter as migrações 009 e
010, já aplicadas nesta instalação. O usuário faz o upload do ZIP no cPanel;
extrair o conteúdo na raiz do subdomínio, incluindo .htaccess.

Responsável continua sendo texto informado pela equipe. Busca por endereço,
etiquetas, checklists e atribuição a usuários cadastrados ficam para próximas
entregas. Não há mensagens automáticas ou portal externo.

## Validação

Testes de domínio verificaram virada de data em Fortaleza e classificação dos
prazos, incluindo conclusão. Revisão independente identificou o caso de página
vazia após redução da lista, corrigido nesta entrega.
Homologação visual com dados fictícios confirmou os indicadores 2 em andamento,
1 atrasado e 1 para hoje; acesso direto; mudança de retorno para amanhã reduziu
hoje para zero; filtro urgente retornou apenas o atendimento correto.
Nenhum registro fictício foi criado no banco real.

44 testes passaram. Verificação de tipos, lint e compilação passaram. Permanece
o aviso anterior sobre arquivo JavaScript maior que 500 kB. Pacote conferido:
release.local/zimob-central-ocorrencias-20261011.zip, com index.html, .htaccess
e conexão ao Supabase real, sem configuração de homologação.
