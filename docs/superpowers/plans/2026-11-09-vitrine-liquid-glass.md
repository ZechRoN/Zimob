# Ajustes da vitrine pública — 09/11/2026

Escopo: nove comentários do usuário na coleção pública e na página do imóvel. Implementação apenas de interface; nenhuma alteração de esquema ou dados reais.

- [x] Ícones de quartos, banheiros, área em m² e vagas nos cards e na prévia. Área útil preferida; área total identificada quando usada. Dados ausentes aparecem como não informados.
- [x] Cabeçalho com fundo de vidro escuro, blur, saturação, borda e sombra; contraste preservado com fallback sem blur.
- [x] Botão Filtros com expansão/recolhimento e indicador de critérios ativos. Valores mantidos ao recolher.
- [x] Fotos dos cards em proporção 4:3, com curvas suaves somente nos cantos superiores.
- [x] Rodapé com efeito de vidro e divisórias verticais no desktop e horizontais no celular.
- [x] Página do imóvel com superfícies brancas e texto escuro, inclusive quando o painel estiver em tema escuro. Formulário e contato revisados.
- [x] Botões de agendamento e formulário arredondados; links sem botões aninhados no agendamento do imóvel.
- [x] Clique no card abre modal com galeria, informações, acesso à página completa e agendamento. Links reais continuam disponíveis para abrir em outra aba. Esc fecha e devolve foco ao card.
- [x] Banner principal compacto com altura mínima fluida entre 370 e 540 px; cresce quando necessário para não cortar a identidade. Logo com altura limitada e descrição resumida em até três linhas.

Privacidade: somente projeção pública já existente é utilizada; não são renderizados rua, número, complemento, CEP ou coordenadas. Cidade e bairro são preservados. O CSS novo está restrito às páginas públicas e ao modal.

Verificações: 12 testes focados passaram (apresentação, filtros, privacidade, logo), typecheck e lint sem erros, build concluído. Navegador: componentes reais com dados fictícios, tema escuro ativo, desktop e 390x844; filtros, galeria, Esc, foco, link completo e layout responsivo conferidos. Preço escuro em superfície branca e raio de 14px no botão verificados via estilo computado. Não houve envio de formulários reais.

Pacote completo: release.local/zimob-vitrine-liquid-glass-20261109.zip. Conferidos index.html, .htaccess e assets; sem fontes, dados de teste, credenciais ou SQL. Publicação no cPanel pelo usuário. Banco não requer atualização. Prévia salva em tmp/vitrine-modal-mobile-20261109.png.

Revisão independente: sem regressões concretas de privacidade, navegação, foco, valores ou escopo do CSS. Cenário adicional de logo alta em tela curta foi corrigido e conferido em 390x700 com logo quadrada e descrição longa: logo abaixo do cabeçalho, botão dentro do banner e ausência de rolagem horizontal. A altura se adapta ao conteúdo para impedir cortes.
