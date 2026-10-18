# Portal: busca e filtros no banco

Entrega de 11/10/2026. A busca do proprietário consulta todos os registros autorizados, antes da paginação. É possível procurar pelo título, código ou imobiliária; imóveis também aceitam cidade e bairro. A busca não distingue maiúsculas/minúsculas e trata caracteres como `%` literalmente. Não pesquisa comentários, nomes de inquilinos, descrição interna ou documentos.

Em Ocorrências, os filtros são Todos, Em aberto, Concluídos e Retorno vencido. Em aberto inclui situações diferentes de concluída. Retorno vencido usa o dia de Fortaleza, exige data anterior a hoje e exclui concluídos. Busca e filtro podem ser combinados. A contagem reflete os resultados filtrados, com vinte por página.

Trocar de seção ou criar uma solicitação limpa os filtros e volta à primeira página. O botão Buscar aplica o texto digitado; Limpar filtros restaura a consulta. A tela informa o texto aplicado para distingui-lo de uma edição ainda não pesquisada.

Migração: `supabase/migrations/202610110026_owner_portal_search.sql`. Preserva os campos e regras de autorização existentes. Não libera novas contas, não modifica registros de clientes e não envia mensagens. Interfaces anteriores continuam consultando sem filtro.

A migração 026 foi instalada e conferida no Supabase real: busca e filtros presentes, acesso anônimo bloqueado. Evidência: `tmp/portal-busca-banco-20261011.png`. Os 79 testes da suíte completa passaram, assim como verificação de tipos, análise de código e build.

Os testes verificam busca fora da primeira página, texto literal, exclusão de conteúdo interno, combinação de filtros, limites de entrada, paginação e isolamento. A revisão de código não encontrou problemas materiais.

Pacote cumulativo: `release.local/zimob-portal-busca-20261011.zip`. Upload pelo usuário no cPanel; conferência visual da versão publicada pendente da publicação.
