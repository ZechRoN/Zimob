# Conclusão das fases do Zimob

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans para executar as tarefas e manter este registro atualizado.

**Goal:** Concluir as lacunas implementáveis do plano de locações, sem apresentar integrações sem homologação como prontas.

**Architecture:** Revisões contratuais por competência, imutáveis e registradas por RPC com isolamento. Integrações externas em tarefas próprias, mantendo credenciais fora do navegador.

**Tech Stack:** React, TypeScript, TanStack Query, Supabase/Postgres, testes Node/PGlite.

**Spec:** docs/relatorios/2026-10-09-plano-evolucao-locacoes.md

## Global Constraints

- Uploads no cPanel são feitos pelo usuário; preparar pacote cumulativo.
- Não movimentar dinheiro, emitir notas ou registrar títulos reais durante desenvolvimento/testes.
- Preservar fechamentos, permissões e separação entre imobiliárias.
- Não presumir índices, dados fiscais, credenciais ou contratos reais de exemplo.

## Review Focus

- Reajuste retroativo não pode alterar competência com fechamento aprovado.
- Cliques repetidos não duplicam alteração; alterações concorrentes exigem atualização.
- Renovação deve impedir sobreposição com outro contrato do mesmo imóvel.
- Consulta mensal usa os termos vigentes, preservando competências anteriores.
- Retornos de integrações externas devem ser confirmados pelo prestador antes de apresentar sucesso.

## Tarefas

- [x] 1. Reajustes, aditivos financeiros e prorrogação de vigência: revisões e RPC, integração com prévia/conferência/pendências e histórico; permissões, idempotência, conflito, fechamentos e sobreposição testados. Concorrência de conexões reais não foi submetida a teste de carga.
- [x] 2a. Importação assistida de pessoas, imóveis e contratos: CSV, mapeamento, prévia revertida, gravação atômica e referências de origem.
- [ ] 2b. Importação de saldos, títulos, encargos e anexos do legado; amostra real, data de corte e reconciliação do piloto. Não há formato de origem nem amostra validada disponíveis para esse desenvolvimento.
- [x] 3. Portal do locatário e extratos: acesso explícito, conversas e anexos separados, autorização financeira adicional desligada por padrão e demonstrativos com download.
- [ ] 4. Integrações: conector fiscal, cobrança bancária, comunicação e assinatura; registrar separadamente o que falta habilitar e homologar em cada prestador.
- [x] 5. Encerramento desta entrega: 100 testes passaram, tipos/lint/build passaram, banco atualizado, URLs dos portais verificadas, pacote cumulativo preparado e partes ainda abertas registradas em `docs/ATUALIZACAO-CONTRATOS-IMPORTACAO-PORTAIS.md`.

## Decisões de execução

- Reajuste inicial é informado por valor ou percentual confirmado, sem buscar índice externo automaticamente. Alterações financeiras passam a valer no primeiro dia da competência selecionada.
- Contrato ativado mantém seus termos de origem; revisões posteriores compõem a prévia por competência. Renovação prorroga o término e registra a data anterior, sem trocar partes, imóvel ou recriar contrato.
- Transferências, boletos e notas reais exigem habilitação externa; não serão simulados como operações concluídas.
- Compartilhamento financeiro exige `statements_enabled`, com padrão falso também para vínculos antigos. Nenhum proprietário/locatário recebe acesso financeiro por migração.
- Antes da integração NFE.io, revalidar o canal fiscal e a API: a documentação atual informa descontinuação do grupo de cadastro `/v1/companies`, substituído pelo gerenciamento de contribuintes. O plano de outubro não deve ser copiado sem atualizar esse contrato. Fontes consultadas em 06/11/2026: https://nfe.io/docs/desenvolvedores/rest-api/nota-fiscal-de-servico-v1/companies/ e https://nfe.io/docs/documentacao/gerenciamento-empresas/visao-geral/.
