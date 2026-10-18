# Integração de NFS-e Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir que cada imobiliária prepare, emita, acompanhe e arquive NFS-e de suas receitas por meio da NFE.io.

**Architecture:** O navegador guarda apenas dados fiscais públicos e rascunhos. O Supabase armazena registros fiscais isolados por imobiliária e uma Edge Function guarda credenciais criptografadas e conversa com a NFE.io. A interface cria um instantâneo fiscal antes da emissão e acompanha os estados persistidos pelo conector.

**Tech Stack:** React 19, TypeScript, TanStack Query/Router, Supabase Postgres, RLS, Storage privado, Supabase Edge Functions (Deno), Node test runner com `tsx`.

**Spec:** `docs/superpowers/specs/2026-10-18-integracao-nfse-design.md`

## Global Constraints

- A NFS-e é emitida pelo CNPJ e conta NFE.io da imobiliária.
- Chave NFE.io, certificado e segredo jamais entram no frontend, build Vite, logs ou tabelas legíveis pelo cliente.
- `owner`, `admin` e `financeiro` operam notas; somente `owner` e `admin` alteram configuração fiscal.
- Produção permanece bloqueada até homologação e validação contábil da imobiliária.
- Uma receita tem somente uma NFS-e ativa; repetição usa a mesma chave de idempotência.
- Estados permitidos: `rascunho`, `na_fila`, `processando`, `autorizada`, `rejeitada`, `cancelada`.

## Review Focus

- Queda de rede deve reaproveitar a mesma emissão, nunca duplicar a NFS-e; Task 3.
- Uma imobiliária não lê configurações, notas ou arquivos de outra; Task 1.
- Nota autorizada mantém seu instantâneo mesmo após mudança na receita ou pessoa; Task 2.
- Rejeitada não pode aparecer como autorizada nem oferecer documento inexistente; Task 3.
- Chave enviada na conexão não pode surgir no React, banco público ou erro; Task 3.

---

## Estrutura de arquivos

- `supabase/migrations/202610180027_service_invoices.sql`: tabelas, índices, RLS e armazenamento fiscal.
- `src/lib/service-invoices.ts`: estados, instantâneo e idempotência.
- `tests/service-invoices.test.ts`: testes do domínio fiscal.
- `src/components/fiscal-settings.tsx`: dados fiscais e conexão sem reter segredo.
- `src/components/service-invoice-dialog.tsx`: prévia e confirmação explícita.
- `src/components/service-invoice-history.tsx`: histórico, erros e documentos.
- `src/routes/app.configuracoes.tsx`: aba Fiscal e NFS-e.
- `src/routes/app.financeiro.tsx`: preparar nota e histórico.
- `supabase/functions/_shared/fiscal-crypto.ts`: criptografia de credencial.
- `supabase/functions/_shared/nfeio.ts`: adaptador NFE.io.
- `supabase/functions/fiscal-credentials/index.ts`: conexão e armazenamento cifrado.
- `supabase/functions/fiscal-nfse/index.ts`: emissão, consulta e cancelamento.
- `tests/fiscal-connector.test.ts`: contratos do adaptador com `fetch` simulado.
- `docs/ATUALIZACAO-NFSE.md`: implantação e homologação.

### Task 1: Modelo fiscal e isolamento por imobiliária

**Files:**
- Create: `supabase/migrations/202610180027_service_invoices.sql`
- Create: `src/lib/service-invoices.ts`
- Create: `tests/service-invoices.test.ts`
- Modify: `src/integrations/supabase/types.ts`

**Interfaces:**
- Consumes: `revenue.id`, `revenue.company_id`, `revenue.amount`, `revenue.date`, `revenue.description` e `private.has_company_role`.
- Produces: `createServiceInvoiceSnapshot(input: RevenueInvoiceInput): ServiceInvoiceSnapshot`, `createServiceInvoiceKey(invoiceId: string): string`, `canTransitionServiceInvoice(from: ServiceInvoiceStatus, to: ServiceInvoiceStatus): boolean`.

- [ ] **Step 1: Escrever teste de estado, idempotência e instantâneo**

```ts
assert.equal(createServiceInvoiceKey('invoice-1'), 'zimob-nfse-invoice-1')
assert.equal(canTransitionServiceInvoice('processando', 'autorizada'), true)
assert.equal(canTransitionServiceInvoice('autorizada', 'rascunho'), false)
assert.equal(createServiceInvoiceSnapshot(input).sourceRevenueId, input.revenueId)
```

- [ ] **Step 2: Executar a falha esperada**

Run: `node --import tsx --test tests/service-invoices.test.ts`

Expected: FAIL porque o módulo não existe.

- [ ] **Step 3: Implementar o domínio fiscal mínimo**

Criar tipos, transições e instantâneo em `src/lib/service-invoices.ts`; valores monetários via strings decimais e chave `zimob-nfse-<uuid>`.

- [ ] **Step 4: Criar a migração fiscal**

Criar `fiscal_company_settings`, `service_invoice`, `service_invoice_attempt`, `service_invoice_file` e uma tabela de credencial cifrada sem grants/policies para cliente. Armazenar em nota: receita, instantâneo JSONB, estado, idempotência única, referência externa, número, chave de acesso e mensagem segura. Aplicar RLS por empresa e índice único parcial para nota ativa por receita.

- [ ] **Step 5: Atualizar tipos Supabase**

Refletir apenas tabelas fiscais seguras em `src/integrations/supabase/types.ts`; nenhum campo de credencial chega aos tipos do navegador.

- [ ] **Step 6: Verificar domínio e isolamento de banco**

Run: `node --import tsx --test tests/service-invoices.test.ts`

Expected: PASS. Aplicar em homologação e testar duas imobiliárias, confirmando que uma não seleciona a nota da outra.

- [ ] **Step 7: Commit**

```bash
git add supabase/migrations/202610180027_service_invoices.sql src/lib/service-invoices.ts src/integrations/supabase/types.ts tests/service-invoices.test.ts
git commit -m "feat: add fiscal invoice domain"
```

### Task 2: Configuração fiscal e prévia no Financeiro

**Files:**
- Create: `src/components/fiscal-settings.tsx`
- Create: `src/components/service-invoice-dialog.tsx`
- Create: `src/components/service-invoice-history.tsx`
- Modify: `src/routes/app.configuracoes.tsx`
- Modify: `src/routes/app.financeiro.tsx`
- Test: `tests/service-invoices.test.ts`

**Interfaces:**
- Consumes: os tipos e `createServiceInvoiceSnapshot()` da Task 1.
- Produces: perfil fiscal sem segredo, rascunho e solicitação `na_fila` à função da Task 3.

- [ ] **Step 1: Escrever teste que garante instantâneo independente da receita**

```ts
const snapshot = createServiceInvoiceSnapshot(revenueInput)
assert.equal(snapshot.description, 'Taxa de administração - outubro')
assert.equal(snapshot.amount, '1500.00')
assert.notEqual(snapshot, revenueInput)
```

- [ ] **Step 2: Executar a falha esperada**

Run: `node --import tsx --test tests/service-invoices.test.ts`

Expected: FAIL até o instantâneo conter os campos fiscais necessários.

- [ ] **Step 3: Implementar `FiscalSettings` e a aba de Configurações**

Permitir a `owner/admin` salvar razão social, CNPJ, inscrição municipal, município IBGE, regime, códigos de serviço e descrição padrão. O botão “Conectar NFE.io” envia a chave diretamente para `fiscal-credentials`, limpa o campo no sucesso e só mostra estado da conexão.

- [ ] **Step 4: Implementar prévia e histórico no Financeiro**

Adicionar “Preparar NFS-e” à receita. Exigir tomador, competência, descrição e código do serviço antes do rascunho. “Emitir NFS-e” pede confirmação, muda para `na_fila` e chama a Edge Function somente com o ID. A aba “Notas fiscais” mostra estado, número, erro seguro e documentos somente quando existirem.

- [ ] **Step 5: Bloquear duplicidade e edição após fila**

Desabilitar nova prévia para receita com nota ativa e tornar o instantâneo somente leitura desde `na_fila`.

- [ ] **Step 6: Verificar aplicação**

Run: `node --import tsx --test tests/service-invoices.test.ts && npm run typecheck && npm run lint`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/components/fiscal-settings.tsx src/components/service-invoice-dialog.tsx src/components/service-invoice-history.tsx src/routes/app.configuracoes.tsx src/routes/app.financeiro.tsx tests/service-invoices.test.ts
git commit -m "feat: add fiscal invoice preparation UI"
```

### Task 3: Conector NFE.io seguro

**Files:**
- Create: `supabase/functions/_shared/fiscal-crypto.ts`
- Create: `supabase/functions/_shared/nfeio.ts`
- Create: `supabase/functions/fiscal-credentials/index.ts`
- Create: `supabase/functions/fiscal-nfse/index.ts`
- Create: `tests/fiscal-connector.test.ts`
- Create: `docs/ATUALIZACAO-NFSE.md`
- Modify: `.env.example`

**Interfaces:**
- Consumes: nota persistida, chave `zimob-nfse-<id>` e secret de função `FISCAL_CREDENTIAL_ENCRYPTION_KEY`.
- Produces: `encryptCredential`, `decryptCredential`, `NfeioClient.createServiceInvoice`, `NfeioClient.getServiceInvoice` e `NfeioClient.cancelServiceInvoice`.

- [ ] **Step 1: Escrever testes de adaptador que falham**

```ts
assert.equal(result.status, 'processando')
assert.equal(request.headers.get('Idempotency-Key'), 'zimob-nfse-invoice-1')
assert.equal(normalizeNfeioStatus(rejected).status, 'rejeitada')
assert.doesNotMatch(serializedError, /apiKey|senha|credential/i)
```

- [ ] **Step 2: Executar a falha esperada**

Run: `node --import tsx --test tests/fiscal-connector.test.ts`

Expected: FAIL porque o adaptador não existe.

- [ ] **Step 3: Implementar criptografia e conexão segura**

Usar AES-GCM WebCrypto e a secret `FISCAL_CREDENTIAL_ENCRYPTION_KEY`. A função de credencial valida JWT/papel, persiste texto cifrado e devolve somente `{ connected: true }`.

- [ ] **Step 4: Implementar cliente NFE.io e função fiscal**

Montar payload a partir de `service_invoice.snapshot`, usar idempotência e normalizar pendente, autorizada e rejeitada. `fiscal-nfse` aceita `emit`, `consult` ou `cancel`, registra tentativa, reaproveita referência externa e exige motivo de cancelamento entre 15 e 255 caracteres. Nunca devolver corpo cru ou cabeçalhos de erro do provedor.

- [ ] **Step 5: Guardar documentos privados**

Após autorização, buscar XML/PDF quando disponíveis, gravar em bucket privado por empresa/nota e salvar metadados. A UI usa URL assinada temporária.

- [ ] **Step 6: Verificar conector**

Run: `node --import tsx --test tests/fiscal-connector.test.ts`

Expected: PASS para emissão imediata, pendente, rejeitada, repetida e cancelamento.

- [ ] **Step 7: Documentar e commit**

Documentar segredo, conta NFE.io por empresa e homologação sem incluir chaves reais.

```bash
git add supabase/functions tests/fiscal-connector.test.ts .env.example docs/ATUALIZACAO-NFSE.md
git commit -m "feat: add secure NFS-e connector"
```

### Task 4: Implantação controlada e validação ponta a ponta

**Files:**
- Modify: `README.md`
- Modify: `docs/ATUALIZACAO-NFSE.md`

**Interfaces:**
- Consumes: Tasks 1–3 e uma conta NFE.io de homologação da imobiliária piloto.
- Produces: fluxo validado de receita para NFS-e autorizada em homologação, com documentos privados.

- [ ] **Step 1: Registrar cenário de aceitação**

Documentar: administrador configura dados sem segredo; financeiro prepara; confirma; sistema processa; consulta autoriza; XML/PDF ficam disponíveis; outra imobiliária não vê os dados.

- [ ] **Step 2: Executar suíte e build**

Run: `node --import tsx --test tests/service-invoices.test.ts tests/fiscal-connector.test.ts && npm run typecheck && npm run lint && npm run build`

Expected: PASS.

- [ ] **Step 3: Aplicar homologação**

Aplicar migração, configurar secret apenas nas funções, implantar funções e bucket privado. Conferir que segredo não foi incluído no build.

- [ ] **Step 4: Validar com imobiliária piloto**

Emitir uma única NFS-e de homologação com os dados da imobiliária piloto. Registrar resultado no documento; não ativar produção sem confirmação contábil.

- [ ] **Step 5: Atualizar README e commit**

```bash
git add README.md docs/ATUALIZACAO-NFSE.md
git commit -m "docs: add NFS-e rollout guidance"
```

## Revisão do plano

- Cobertura: configuração, isolamento, prévia, confirmação, estados, idempotência, consulta, cancelamento, XML/PDF, auditoria e homologação são atendidos pelas Tasks 1–4.
- Consistência: telas consomem o domínio da Task 1; funções operam apenas sobre IDs e instantâneos persistidos; segredos ficam só na Task 3.
- Proporção: o plano define interfaces, decisões e verificações sem antecipar o código do adaptador.
