# Pessoas e imóveis — primeiro incremento

> Execução nesta sessão com superpowers:executing-plans e testes de regressão.

**Goal:** entregar cadastro PF/PJ pesquisável e imóveis completos, com proprietário vinculado e códigos internos protegidos.

**Architecture:** tabelas `person` e `property_internal` com RLS; gravação do imóvel e seus dados internos em uma RPC transacional. Interface reutiliza React Query, Supabase e os componentes existentes.

**Tech Stack:** React, TypeScript, PostgreSQL/Supabase, PGlite.

**Spec:** ../../relatorios/2026-10-09-plano-evolucao-locacoes.md — CAD-01/02/04/05 e parte de CAD-06/BASE-01.

## Limites deste incremento

- Trabalhar na branch existente `codex/zimob-identity`, preservando relatórios e arquivos não rastreados. Não há necessidade de interromper o desenvolvimento para criar outro checkout.
- Pessoas: acesso de Master, titular, administrador e financeiro; dados internos do imóvel: leitura desses perfis, edição por titular/administrador/Master. Corretores/captadores mantêm edição dos dados comerciais.
- CPF/CNPJ opcionais, normalizados e únicos por imobiliária quando informados; CNPJ admite formato alfanumérico. Validar formato; não alegar consulta cadastral oficial.
- Não apagar pessoas: arquivamento preserva vínculos. Não copiar dados pessoais das imagens.
- Não aplicar migração em produção nem publicar nesta entrega.
- Contas bancárias, arquivos privados, importação e contratos ficam nos próximos incrementos; não declarar a etapa 1 inteira concluída.

## Review Focus

1. Documento repetido com outra máscara não pode criar outra pessoa da mesma empresa.
2. Corretor e outra imobiliária não leem documentos pessoais ou códigos internos.
3. Edição de foto/título preserva o endereço completo e dados desconhecidos do JSON legado.
4. Erro no vínculo do proprietário desfaz também a alteração comercial do imóvel.
5. Arquivamento não apaga histórico nem impede editar imóvel já vinculado.

## Tarefa 1 — Domínio e persistência

Arquivos: `tests/supabase.test.ts`, `tests/people-property.test.ts`, `src/lib/people-property.ts`, `supabase/migrations/202610090004_people_properties.sql`.

- [x] Testes antes da implementação: normalização, preservação de endereço; RLS, duplicatas, vínculo cruzado, transação, auditoria e vitrine pública.
- [x] Executar testes novos e confirmar falha pela ausência da implementação.
- [x] Implementar tabelas, validação, auditoria e `zimob_save_property(input jsonb)`.
- [x] Implementar funções puras de entrada e tipos; executar testes até aprovação.

## Tarefa 2 — Interface e integração

Arquivos: `src/routes/app.pessoas.tsx`, `src/components/person-form.tsx`, `src/components/property-form.tsx`, `src/routes/app.imoveis.tsx`, `src/components/sidebar-tenant.tsx`, `src/components/guards.tsx`, `src/integrations/supabase/types.ts` e rota gerada.

- [x] Tela de pessoas com busca, filtros PF/PJ, ativos/arquivados, cadastro/edição e estado de erro.
- [x] Formulário completo de imóveis, vínculo de proprietário, campos internos e gravação transacional.
- [x] Validar tipos, lint, testes e fluxos de interface com dados sintéticos.
- [x] Gerar build final após as correções.
- [x] Revisão final: tentativa independente indisponível por limite de uso; revisão local adicional executada.
- [x] Documentar migração e o que ficou para o próximo incremento.

## Registro de execução

- Autorização: usuário pediu iniciar desenvolvimento após receber o plano geral. Decisões rotineiras desta fatia registradas acima; não dependem das regras financeiras em aberto.
- Base: testes, tipos e lint passaram anteriormente; confirmar novamente com a alteração.
- Tarefa 1: concluída. Falhas iniciais confirmadas por ausência do módulo/tabelas; correções verificadas em PGlite. Ajustes: ambiguidade de coluna JSON e atualização de vínculo arquivado sem passar pelo gatilho de inserção.
- Tarefa 2: concluída. Busca de proprietário não desmonta o formulário; dados digitados preservados. Interface validada com respostas locais simuladas, incluindo PF/PJ, arquivamento, criação/edição de imóvel, endereço legado, campo interno, perfil de corretor, falta de migração e viewport de 390 px.
- Verificação final: 30 testes aprovados, typecheck e lint sem erros. Build anterior aprovado, com aviso de bundle acima de 500 kB; rebuild final registrado abaixo.
- Revisão independente solicitada conforme skill; agente sem execução por limite de uso. Revisão do autor: RLS, allowlist da RPC, consistência transacional, campos da vitrine, arquivamento, erros e persistência dos formulários. Limitação: não substitui revisão independente antes de produção.
- Entrega local: alterações mantidas na branch existente; sem publicação ou migração remota. Instruções em `docs/ATUALIZACAO-PESSOAS-IMOVEIS.md`.
- Build final aprovado (42,91s), preservado aviso de bundle acima de 500 kB. Pacote `release.local/zimob-pessoas-imoveis-20261009.zip` verificado com index.html e .htaccess, sem arquivo .env. Aplicar a migração antes de instalar esse pacote.
