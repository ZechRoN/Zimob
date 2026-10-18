# Zimob

Gestão imobiliária com React/Vite e Supabase. O código pertence ao repositório ZechRoN/Zimob. Login, banco, permissões e arquivos funcionam no Supabase; não há dependência da Blink para executar ou publicar.

## Executar

Use Node.js 22 ou superior.

1. `npm ci`
2. Copie `.env.example` para `.env.local` e informe a chave **publicável** do projeto Supabase. Nunca use service_role/secret no frontend.
3. `npm run dev` e abra `http://localhost:3000`.

## Banco

Projeto indicado: `kfobwttzodrmfuutuxhk`.

As migrações em `supabase/migrations` são ordenadas por nome. A primeira prepara o schema; a segunda adiciona funções, validações e políticas de Storage. Aplique uma única vez em banco novo, dentro de transação. Em um banco existente, inspecione schema e histórico antes de aplicar; não execute a base cegamente nem apague dados para compatibilizar.

A conta Master é o email confirmado configurado em `app_config.super_admin_emails`. Nesta instalação, o email herdado da configuração do projeto é `contato@zivello.com.br`. Nenhum primeiro visitante recebe privilégios automaticamente.

O Master cadastra a imobiliária e autoriza o email do titular. Use **Abrir imobiliária** para selecionar o contexto. O titular e os corretores criam sua própria conta e confirmam o email; o vínculo é realizado no primeiro acesso. Convites de equipe são autorizações por email; compartilhe o endereço de entrada manualmente.

## Autenticação e publicação

Em Supabase > Authentication > URL Configuration, defina a URL pública do frontend e permita os redirecionamentos `/entrar` e `/reset-senha`, além dos equivalentes em localhost durante desenvolvimento. Mantenha confirmação de email habilitada e configure SMTP para entrega de emails de autenticação em produção.

`npm run build` gera `dist`. Hospede esse diretório em um serviço de frontend com fallback de rotas para `index.html`. O repositório inclui configurações para Vercel e Netlify. Configure as duas variáveis públicas de `.env.example` no provedor antes de compilar. GitHub guarda o código e Supabase executa o backend; o frontend precisa de hospedagem própria.

Destino escolhido: **https://zimob.zivello.com.br**, na HostGator. Envie o conteúdo de `dist` (incluindo `.htaccess`) à pasta raiz desse subdomínio no cPanel. O `.htaccess` preserva arquivos estáticos e direciona as rotas do aplicativo para `index.html`. Habilite HTTPS válido antes do primeiro login público. Não envie `.env.local`, fontes ou `node_modules` à pasta pública.

## Módulos

Imóveis/fotos/vitrine, leads/funil, propostas, visitas/agendamento público, equipe, financeiro, comissões e relatórios. Imagens de divulgação em `logos` e `property-photos` são públicas; escrita limitada por imobiliária e papel. Não use esses buckets para documentos privados.

O primeiro incremento de locações adiciona Pessoas (PF/PJ, papéis, busca e arquivamento) e amplia Imóveis com endereço completo, proprietário vinculado e dados internos de concessionárias/IPTU. Requer aplicar `202610090004_people_properties.sql` antes de publicar o novo frontend. Veja [instalação e limites](docs/ATUALIZACAO-PESSOAS-IMOVEIS.md).

A continuação adiciona contas bancárias por pessoa e documentos privados em Pessoas e Imóveis, com download autenticado, histórico e recuperação de envios pendentes. Requer também `202610090005_bank_documents.sql`. Veja [instalação e limites de contas/documentos](docs/ATUALIZACAO-CONTAS-DOCUMENTOS.md).

O módulo Locações adiciona contratos, encargos com vigência e prévia mensal calculada no servidor. Requer `202610090006_rental_contracts.sql`. Veja [regras, instalação e limites de contratos](docs/ATUALIZACAO-CONTRATOS-PREVIA.md). Cobranças definitivas, aditivos e integrações bancárias permanecem nas próximas etapas.

Ajustes por competência permitem não cobrar ou substituir um encargo em um único mês, com justificativa e restauração da regra mensal. Requer `202610090007_rental_exceptions.sql`. A interface também ganhou rolagem com a barra azul do sistema. Veja [instalação e comportamento](docs/ATUALIZACAO-EXCECOES-ROLAGEM.md).

WhatsApp abre links manuais; notificações comerciais e cobrança automática não estão integradas. Planos/limites são ilustrativos. AI Growth calcula sugestões por regras; não chama modelos de IA. Aceitar uma proposta não lança receita automaticamente: registre receita e comissão separadamente.

## Validação

Ocorrências e manutenções dentro do contrato foram implementadas na primeira entrega
local desta fase, com responsável, retorno, orçamento e histórico de mensagens.
Requer migração 009 e publicação correspondentes. Veja [operação e instalação](docs/ATUALIZACAO-OCORRENCIAS.md).

Fotos e comprovantes privados por ocorrência e crédito de reparo integrado à prévia
e ao fechamento foram implementados localmente. Requer também migração 010.
Veja [operação, proteções e instalação](docs/ATUALIZACAO-CREDITOS-REPARO.md).
Preferência de publicação: preparar o ZIP e avisar o usuário; ele realiza o upload
no cPanel do Zimob para agilizar. Não fazer o upload automaticamente.

Central de ocorrências em Locações reúne atendimentos da carteira, indicadores
de retorno e filtros. Sem nova migração SQL. Veja [operação e publicação](docs/ATUALIZACAO-CENTRAL-OCORRENCIAS.md).

Checklists por ocorrência organizam a rotina, com progresso e histórico interno
de conclusão, desmarcação e arquivamento. Requer migração 011. Veja [operação e instalação](docs/ATUALIZACAO-CHECKLISTS.md).

A central mostra progresso e próximas tarefas pendentes de cada checklist,
com atualização após alterações no atendimento. Veja [resumos e publicação](docs/ATUALIZACAO-RESUMO-CHECKLISTS.md).

A central também oferece busca pelo código completo do contrato e limpeza de
todos os filtros. Veja [busca por contrato e publicação](docs/ATUALIZACAO-FILTROS-OCORRENCIAS.md).

Alertas de urgentes e atendimentos sem retorno abrem as filas correspondentes.
Veja [alertas da central](docs/ATUALIZACAO-ALERTAS-OCORRENCIAS.md).

A fila dos próximos sete dias ajuda a planejar os retornos da equipe.
Veja [período e publicação](docs/ATUALIZACAO-RETORNOS-SEMANA.md).

Fechamentos permitem baixar um demonstrativo mensal dos valores preservados.
Veja [uso e publicação](docs/ATUALIZACAO-DEMONSTRATIVO-MENSAL.md).

Locações também reúne os fechamentos da carteira por competência e situação.
Veja [central de fechamentos](docs/ATUALIZACAO-CENTRAL-FECHAMENTOS.md).

A central oferece download direto do demonstrativo de cada revisão.
Veja [demonstrativos pela central](docs/ATUALIZACAO-DEMONSTRATIVO-CENTRAL.md).

A central permite localizar fechamentos pelo código completo do contrato.
Veja [busca e limpeza dos filtros](docs/ATUALIZACAO-BUSCA-FECHAMENTOS.md).

O financeiro distingue erros de consulta de saldos zero. Checklists tiveram
a migração 011 aplicada no banco real em 11/10/2026.
Veja [validação e publicação](docs/ATUALIZACAO-FINANCEIRO-CONSULTAS.md).

Locações reúne contratos ativos com vigência vencida ou término em até 30 dias.
Veja [vencimentos de contratos](docs/ATUALIZACAO-VENCIMENTOS-CONTRATOS.md).

A agenda de vencimentos oferece busca pelo código completo do contrato.
Veja [busca nos vencimentos](docs/ATUALIZACAO-BUSCA-VENCIMENTOS.md).

Novos encargos podem ter a última competência calculada pela quantidade de parcelas mensais.
Veja [cadastro assistido de parcelas](docs/ATUALIZACAO-PARCELAS-ENCARGOS.md).

Contratos possuem documentos privados vinculados diretamente à locação.
A migração 014 foi instalada no banco real. Veja [documentos do contrato](docs/ATUALIZACAO-DOCUMENTOS-CONTRATOS.md).

Fechamentos podem ser comparados com o cálculo atual da mesma competência.
Veja [comparação de valores e composição](docs/ATUALIZACAO-COMPARACAO-FECHAMENTOS.md).

Documentos, encargos e histórico de fechamentos distinguem contagem indisponível de lista vazia.
Veja [confiabilidade das consultas do contrato](docs/ATUALIZACAO-CONSULTAS-CONTRATO.md).

Locações identifica contratos sem fechamento aprovado na competência escolhida.
A migração 015 foi instalada no banco real. Veja [fechamentos pendentes](docs/ATUALIZACAO-FECHAMENTOS-PENDENTES.md).

A fila de fechamentos oferece atalhos para mês anterior, seguinte e atual.
Veja [navegação das competências](docs/ATUALIZACAO-NAVEGACAO-COMPETENCIAS.md).

A fila permite busca pelo código completo do contrato, combinada com a competência.
Veja [busca nos fechamentos pendentes](docs/ATUALIZACAO-BUSCA-FECHAMENTOS-PENDENTES.md).

Pendências podem ser filtradas pela situação atual do contrato.
Veja [ativos e encerrados na conferência mensal](docs/ATUALIZACAO-SITUACAO-PENDENCIAS.md).

A página de pendências pode ser exportada para CSV com competência e filtros.
Veja [exportação para planilha](docs/ATUALIZACAO-EXPORTACAO-PENDENCIAS.md).

A exportação também pode coletar todas as páginas que correspondem aos filtros.
Veja [exportação completa das pendências](docs/ATUALIZACAO-EXPORTACAO-COMPLETA-PENDENCIAS.md).

A central de ocorrências permite consultar retornos entre duas datas.
Veja [período personalizado de retornos](docs/ATUALIZACAO-PERIODO-OCORRENCIAS.md).

A central destaca atendimentos aguardando proprietário ou orçamento.
Veja [indicadores de espera](docs/ATUALIZACAO-ESPERAS-OCORRENCIAS.md).

Vencimentos de contratos oferece planejamento de 30, 60 e 90 dias.
Veja [planejamento dos vencimentos](docs/ATUALIZACAO-PLANEJAMENTO-VENCIMENTOS.md).

Validade de garantias também oferece planejamento de 30, 60 e 90 dias.
Veja [planejamento das garantias](docs/ATUALIZACAO-PLANEJAMENTO-GARANTIAS.md).

A central identifica contratos ativos sem garantia informada.
Veja [contratos sem garantia](docs/ATUALIZACAO-CONTRATOS-SEM-GARANTIA.md).

A central de ocorrências destaca serviços agendados e em execução.
Veja [andamento dos serviços](docs/ATUALIZACAO-ANDAMENTO-SERVICOS.md).

Os dez indicadores da central são calculados juntos em uma consulta.
Veja [consulta dos indicadores](docs/ATUALIZACAO-INDICADORES-OCORRENCIAS.md).

Contratos possuem cadastro de garantias com validade e histórico de revisões.
A migração 012 foi instalada no banco real. Veja [garantias](docs/ATUALIZACAO-GARANTIAS.md).

Locações reúne as validades das últimas garantias dos contratos ativos.
A migração 013 foi instalada no banco real. Veja [central de garantias](docs/ATUALIZACAO-CENTRAL-GARANTIAS.md).

A central de garantias permite combinar período, tipo e código completo do contrato.
Veja [busca de garantias](docs/ATUALIZACAO-BUSCA-GARANTIAS.md).

Fechamento mensal implementado com conferência, valores preservados e cancelamento
justificado. As migrações 004–008 foram aplicadas no banco real em 10/10/2026 e a
publicação correspondente foi verificada. Veja [entrega e validação](docs/ATUALIZACAO-FECHAMENTO-MENSAL.md).

- `npm run typecheck`
- `npm run lint`
- `npm test`: testes PostgreSQL das migrações e testes de domínio legados preservados como referência durante a migração.
- `npm run build`

O workflow GitHub Actions executa essas verificações. Os arquivos de domínio SQLite em `server/native` e seus fixtures em `scripts/native` são usados apenas pelos testes de regressão legados, sem backend executável nem conexão com a plataforma anterior.

- [Planilha da central de ocorrências](docs/ATUALIZACAO-PLANILHA-OCORRENCIAS.md)

- [Ordenação da central de ocorrências](docs/ATUALIZACAO-ORDENACAO-OCORRENCIAS.md)

- [Histórico de alterações das manutenções](docs/ATUALIZACAO-HISTORICO-MANUTENCOES.md)

- [Portal do Proprietário: consulta e liberação de acesso](docs/ATUALIZACAO-PORTAL-PROPRIETARIO.md)

- [Portal do Proprietário: solicitações e conversa](docs/ATUALIZACAO-PORTAL-ATENDIMENTOS.md)

- [Portal do Proprietário: fotos e comprovantes (migrações 021 e 022 instaladas)](docs/ATUALIZACAO-PORTAL-ANEXOS.md)

- [Portal: central de avisos e sino (migração 023 instalada)](docs/ATUALIZACAO-PORTAL-AVISOS.md)

- [Portal: orçamentos de manutenção e decisão do proprietário (migração 024 instalada)](docs/ATUALIZACAO-PORTAL-ORCAMENTOS.md)

- [Portal: comprovantes vinculados aos orçamentos (migração 025 instalada)](docs/ATUALIZACAO-PORTAL-COMPROVANTES.md)

- [Portal: comparação de versões de propostas](docs/ATUALIZACAO-PORTAL-COMPARACAO.md)

- [Portal: andamento dos atendimentos e retorno vencido](docs/ATUALIZACAO-PORTAL-ANDAMENTO.md)

- [Portal: preparar relatos de visita, andamento e conclusão](docs/ATUALIZACAO-PORTAL-RELATOS.md)

- [Portal: busca em todas as páginas e filtros de atendimento](docs/ATUALIZACAO-PORTAL-BUSCA.md)

- [Portal: respostas do proprietário sobre manutenção](docs/ATUALIZACAO-PORTAL-RESPOSTAS.md)
