# Onboarding e tutoriais interativos

## Funcionamento

- Boas-vindas apresentadas uma vez por usuário autenticado ao acessar uma área com guia. “Explorar sozinho” encerra a apresentação e ignora o guia da página atual, permitindo navegar normalmente.
- Guias individuais para as rotas cadastradas em `src/lib/tutorials.ts`, incluindo as áreas da imobiliária, páginas Master e portal do proprietário. Não há guia em páginas públicas de login.
- AI Growth possui oito etapas específicas. O selo Regras é descrito como informativo, preservando seu comportamento real; a busca do cabeçalho não é anunciada como busca global.
- Ajuda / Rever tutorial permite iniciar novamente ou retomar uma etapa em andamento. Guias concluídos ou ignorados não reabrem automaticamente.
- Formulários em modais oferecem ajuda opcional, com guia específico para imóveis e guia por campos rotulados nos demais. Não existe início concorrente de guias.
- Tooltips independentes em rótulos de campos, indicadores e cards AI Growth, além das orientações de navegação já existentes. Funcionam por foco, hover e botão de ajuda no toque, sem sobreposição desfocada.

## Visual e acessibilidade

O destaque usa o retângulo do elemento real, sem clonar conteúdo ou alterar sua regra de negócio. Quatro painéis escurecidos com blur de 4px deixam um recorte nítido para o alvo. O painel de instrução é reposicionado conforme o espaço disponível e tem rolagem quando necessário.

O guia oferece progresso, anterior, próxima etapa, conclusão e fechamento por botão ou Escape. O foco permanece nos controles durante o guia. A desmontagem remove os efeitos e encerra o acompanhamento de posição. Elementos ocultos ou ausentes não prendem o usuário; após aguardar o carregamento, o guia permite avançar com indicação do recurso indisponível.

## Persistência e banco

Migração `20261031003336_user_tutorial_progress.sql` aplicada no projeto `kfobwttzodrmfuutuxhk` e verificada: isolamento RLS ativo, leitura anônima bloqueada e três políticas de leitura/gravação por usuário. Não reaplicar a migração.

O progresso é vinculado a `auth.uid()`, identificado por rota ou modal, e inclui estado, etapa e data atualizada pelo banco. Ausência de registro representa não iniciado. Erros de conexão não bloqueiam a aplicação: o guia continua disponível manualmente e informa falha de gravação.

## Verificação

Testes de domínio cobrem definição das oito etapas, bloqueio de repetição e posicionamento. Teste de banco confirma persistência e isolamento entre contas. A suíte completa passou com 88 testes.

Validação visual local utilizou os componentes reais do guia em uma tela de teste, em desktop e em 390×844: avançar, voltar, concluir, fechar, remover blur, tooltip independente e tutorial dentro de um modal Radix. O login real de um novo usuário no site publicado depende do upload do frontend e deve ser conferido depois da publicação.

## Publicação

O upload no cPanel permanece a cargo do usuário. O ZIP é cumulativo e contém também as melhorias anteriores de locações. Não há credenciais ou dados de usuários no pacote de distribuição.
