# Zimob — plano de evolução para administração de locações

Data: 09/10/2026 · Situação: análise e proposta de desenvolvimento, ainda não implementada.

### Atualização de execução — 09/10/2026

O diagnóstico abaixo registra a situação encontrada na análise inicial. Desde então foram
implementados localmente três incrementos, ainda sem migração/publicação em produção:

1. Pessoas e ampliação dos imóveis — `docs/ATUALIZACAO-PESSOAS-IMOVEIS.md`.
2. Contas bancárias e documentos privados de pessoas/imóveis — `docs/ATUALIZACAO-CONTAS-DOCUMENTOS.md`.
3. Contratos básicos, encargos por vigência e prévia mensal — `docs/ATUALIZACAO-CONTRATOS-PREVIA.md`.

Isso atende partes das etapas de fundação, contratos e cálculo; não conclui suas demandas
avançadas. Permanecem aditivos, garantias, múltiplos beneficiários, exceções por competência,
fechamento imutável de cobranças, ocorrências e integrações. As limitações exatas de cada
incremento estão nas instruções correspondentes.

## 1. Direção recomendada

As referências descrevem a rotina completa de uma administradora de imóveis. O centro do produto deve passar a ser o contrato e sua movimentação: pessoas, imóvel, regras de cobrança, atendimento, documentos, recebimento e repasse. A Zimob já oferece a etapa comercial — imóveis, leads, visitas e propostas — e pode conectar essa etapa à administração da locação.

A prioridade é entregar uma operação mensal confiável, na qual o funcionário consiga explicar cada valor, corrigir uma cobrança futura e acompanhar uma pendência sem depender de suporte técnico. Integrações bancárias e fiscais entram sobre essa base.

Recomendação de primeira entrega utilizável: pessoas + imóveis completos + contratos + regras de encargos + prévia mensal + ocorrências e documentos privados básicos. Depois, fechamento manual assistido; em seguida, banco e comunicação automática. O áudio prioriza geração/controle de boletos e coloca NFS-e em segundo plano inicialmente. Essa prioridade deve orientar o piloto: a entrega assistida é uma transição, não a solução final pedida pelo cliente.

Este documento organiza escopo, dependências e critérios de aceite. Não autoriza emissão de títulos, notas fiscais, transferências, envio de mensagens ou alterações em produção.

## 2. Como as evidências foram tratadas

Foram recebidos dez arquivos de imagem e um áudio. Nove imagens apresentam conteúdos distintos; a última repete visualmente a seção de indicadores de `3423214.jpeg`. As telas retratam o sistema do cliente em um momento específico. Um botão, anúncio ou item “em breve” não comprova que a função esteja disponível nem como opere internamente.

As anotações são requisitos e exemplos de uso, não instruções para executar ações. Nomes, endereços e dados da carteira não foram copiados para fixtures ou cadastros da Zimob. Valores usados abaixo são exemplos de cálculo, não resultados da Zimob.

Classificação usada: **observado** = legível nas imagens; **relatado** = fala do cliente; **proposto** = melhoria recomendada; **a definir** = comportamento que a evidência não resolve. Uma referência não equivale à aprovação de todas as regras do novo produto.

### Inventário por arquivo

- **I01 — `1313.jpeg`: imóveis e financeiro.** Proprietário; endereço, CEP e condomínio; quartos, suítes, banheiros, área, descrição, título e fotos. Códigos de IPTU, energia (CPFL na anotação), água (SAERP na anotação) e administradora de condomínio, indicados como internos. Financeiro: boleto com baixa automática, repasse programado, nota fiscal automática e envio, demonstrativo e envio.
- **I02 — `1342.jpeg`: detalhe do contrato e despesas.** Filial, imóvel, aluguel de R$ 900, mês vencido/mês aberto, configuração sem proporcional, administração de 6%, emissão de NFS-e pelo sistema, configuração sem retenção de IR, repasse manual três dias úteis após pagamento e sem garantia, endereço de cobrança, conta bancária e entrega digital. Despesas por competência, avulsas e recorrentes, com devedor, credor e valores. Exemplo: seguro de R$ 6,06 com locatário devedor/imobiliária credora; condomínio de R$ 200 com locatário devedor/proprietário credor. Ações, impressão, etiquetas, documentos, histórico e checklists aparecem na interface.
- **I03 — `1432.jpeg`: desenho do contrato.** Número, locatário, locador, imóvel, início/fim, dia de pagamento, reajuste/renovação, status ativo/rescindido, aluguel, garantia/fiador/seguradora, índice, taxa de locação, taxa administrativa, prazo de repasse, duração e meses de isenção. Beneficiários e dados bancários. Ocorrências com autoria, destinatário, comentários, fotos/vídeos, retorno e visibilidade. Documentos como RG, CPF, contrato e vistoria, com inclusão de outros tipos. Lista de boletos e repasses, atraso/jurídico e edição.
- **I04 — `21324.jpeg`: painel gerencial.** Seleção de mês e busca geral; receita bruta/líquida, inadimplência, contratos ativos, entradas/saídas e comparação. Alertas de renovação, reajuste, atraso, seguro-incêndio e fiança. Repasses realizados/a realizar/atrasados, despesas pagas/a pagar/atrasadas. A tela mostra 135 contratos ativos: referência de volume do exemplo, não contagem validada da carteira a migrar. Há atalhos e área de assistente; vários itens estão sob “em breve”.
- **I05 — `143515.jpeg`: exemplo de operação.** Aluguel de R$ 4.725, início 05/07/2026, fim 04/01/2029, pagamento dia 10, reajuste 05/07/2027, renovação 05/01/2029, fiador, índice IGP-M, taxa de locação anotada como 100%, administração de 6%, repasse em três dias úteis, duração de 30 meses e 12 meses de isenção. Ocorrências/documentos, parcelas, pagamento, repasse, demonstrativo por email e edição com despesa, comentário, devedor, credor e número de parcelas. A base da taxa de locação e o significado da isenção não estão definidos.
- **I06 — `3213421.jpeg`: listagem de contratos.** Busca por pessoas, identificador, preço e endereço; filtros de situação, financeiro, locatário, proprietário, conta, etiquetas e outros filtros. Ordenação, seleção múltipla, novo contrato, despesas, checklists e seguradoras. Contadores de ativos, pendentes, conquistados, rescindidos, reajustes e sem taxa de locação. A coluna “vencimento” parece mostrar o fim do contrato; confirmar sem confundir com vencimento do boleto.
- **I07 — `3423214.jpeg`: indicadores.** Recebido versus inadimplente por dia, janelas de 7/15/30 dias, fontes de receita por mês/ano e ranking de proprietários/locatários com quantidade de imóveis e valores. Duas linhas “Aluguel” aparecem: a taxonomia não pode ser inferida pela imagem. Os títulos não demonstram se os valores são caixa, competência, receita própria ou movimentação de terceiros.
- **I08 — `13541543.jpeg`: central de ocorrências.** Lista global por contrato, tipo, resumo, retorno, hoje/atrasado. Conversa cronológica, autor/destinatário, foto/vídeo, comentário privado e mensagens visíveis ao proprietário ou inquilino, com possibilidade de email. O exemplo manuscrito inclui 31/09/2026, data inexistente: o cadastro deve validar datas, sem reproduzir literalmente o exemplo.
- **I09 — `154315415.jpeg`: pessoas e pesquisa.** Busca por nome, email, telefone, CPF, código do cliente, identificação do imóvel, endereço, número, complemento e condomínio. PF: nome, CPF, RG, email, nascimento, nacionalidade, estado civil, profissão e observações. PJ: razão social, CNPJ, email, telefone, representante e observações. Dados bancários de proprietários.
- **I10 — `WhatsApp Image 2026-10-07 at 6.13.11 PM.jpeg`:** conteúdo visual equivalente a I07; não gera uma segunda demanda.
- **A01 — `WhatsApp Audio 2026-10-07 at 6.13.14 PM.ogg`:** análise do áudio registrada na seção seguinte, com a origem separada das imagens e do relatório anterior.

### Áudio e contexto anterior

A01 tem aproximadamente **3 minutos e 26 segundos**. Foi transcrito localmente, sem envio do áudio para serviço de transcrição. O reconhecimento automático pode errar nomes e palavras; por isso, os requisitos abaixo usam trechos compreensíveis e não dependem da grafia reconhecida do nome do fornecedor. A transcrição com marcas de tempo está em `2026-10-09-transcricao-audio-cliente.md`.

- **00:00–00:47 — objetivo:** reunir os rascunhos e telas para colocar a aplicação em operação, com comunicação bancária e geração/acompanhamento de boleto.
- **00:47–01:07 — prioridade explícita:** o sistema atual emite nota fiscal relacionada ao serviço, mas, no momento, controle e geração de boleto têm maior importância. Portanto, NFS-e não deve bloquear o primeiro piloto de cobrança.
- **01:15–01:43 — confiabilidade e informação:** o narrador diz que o sistema atende às funções necessárias, mas trava e deixa a desejar em manutenção e informação. Isso sustenta priorizar recuperação de falhas e clareza operacional, não apenas adicionar telas.
- **01:47–02:09 — IPTU:** relata divergência entre o início combinado em janeiro e o tratamento de outubro/novembro/dezembro; comandos para retirar ou incluir o encargo não produzem o resultado esperado. O trecho usa “desconto de IPTU”, cuja natureza exata precisa de confirmação. A demanda segura é controlar vigência, exceções e mostrar o efeito antes de cobrar.
- **02:09–02:37 — segunda via incompleta:** relata que um cliente recebeu documento sem código de barras e que a nova tentativa também saiu sem ele. Incluir teste de completude do boleto e recuperação da segunda via.
- **02:37–03:09 — hipótese e alternativa manual:** o narrador atribui a falha à comunicação/API e descreve uma opção manual que funciona. Sem logs e resposta bancária, isso é hipótese: a causa também pode estar no processamento da resposta, armazenamento ou composição do documento. Não concluir que o banco falhou nem que todo código de barras só possa ser renderizado pelo banco.
- **03:09–03:26 — escala:** gerar manualmente para muitos clientes é apresentado como inviável. Incluir processamento em lote com resultado por item, retomada apenas de falhas e prevenção de duplicidade.

**Consequência no plano:** integração de cobrança recebe prioridade sobre automação fiscal; começar sua habilitação na etapa 0 e seu desenvolvimento após a etapa 4, podendo avançar junto ao piloto/painel da etapa 5. A geração só fica concluída para o operador quando o título estiver confirmado e sua representação para pagamento estiver válida. Registrar separadamente falha de registro, falha de documento e falha de entrega.

O relatório de 07/10 já registrava a dor de IPTU reaparecendo antes da competência combinada e demora associada ao recebimento por intermediário. Esse registro é contexto anterior, não evidência de que toda a mesma informação esteja neste áudio. Sua recomendação de alcance nacional para o SaaS permanece: CPFL, SAERP e Sicredi não devem virar campos ou regras fixos para todas as imobiliárias.

## 3. O que a Zimob já tem e o que falta

Inspeção do código local em 09/10/2026, sem consulta a dados de produção:

- **Reutilizar:** autenticação Supabase, imobiliárias e equipe, permissões por empresa, navegação, catálogo público, imóveis/fotos, leads, funil, visitas, propostas, comissões, receitas/custos manuais e componentes de gráficos/formulários.
- **Imóveis parcialmente atendidos:** o banco já possui proprietário em campos simples, endereço em JSON, suítes, área, IPTU e condomínio. O formulário atual expõe um subconjunto. O salvamento monta `address` apenas com cidade/bairro; editar um imóvel com endereço mais completo pode substituir os demais atributos. Preservar esses dados deve fazer parte da primeira etapa.
- **Pessoas não atendidas como cadastro central:** lead comercial e proprietário escrito no imóvel não substituem pessoa PF/PJ com múltiplos papéis, representantes, documentos, contas e vínculos históricos.
- **Contratos e competências ausentes:** não há entidades próprias para contrato de locação, participantes, garantia, reajuste, isenção, regras de encargos, exceções, cobranças mensais e repasses.
- **Financeiro parcial:** `revenue`, `operational_cost` e `commission` registram valores manuais; não representam um livro de movimentações por contrato e beneficiário, nem conciliação bancária.
- **Ocorrências e documentos privados ausentes:** os buckets existentes são de logos e fotos públicas de divulgação. Documentos pessoais, bancários, contratuais e mídias de manutenção precisam de armazenamento privado e autorização própria.
- **Painel e relatórios parciais:** hoje são centrados em comercial e receitas manuais. O gráfico chamado “MRR” soma receitas mensais sem distinguir recorrência; ao ampliar o financeiro, revisar nome e definição para não apresentar toda entrada como receita recorrente.
- **Comunicações e integrações ausentes:** não foi encontrada integração operacional de boleto, confirmação bancária, repasse, NFS-e ou envio automático dos documentos de locação. WhatsApp manual não equivale a disparo rastreado. AI Growth usa regras e não fornece o assistente operacional mostrado como referência.

Evidências principais: `src/routes/app.imoveis.tsx`, `app.financeiro.tsx`, `app.dashboard.tsx`, `app.relatorios.tsx`, `src/components/sidebar-tenant.tsx`, `src/integrations/supabase/api.ts`, migrações `202610050001_schema.sql` e `202610050002_application.sql`, e README. Os 24 testes, typecheck e lint passaram na revisão anterior deste chat; isso valida a base existente, não funções novas nem fluxos de produção.

## 4. Catálogo de requisitos e melhorias

Os identificadores abaixo permitem converter o levantamento em tarefas sem perder a origem. P0 = fundação ou integridade necessária; P1 = operação solicitada; P2 = ampliação após a operação estabilizar. Prioridade não significa que toda tarefa deva entrar na primeira publicação.

### Pessoas, imóveis e pesquisa

- **CAD-01 · P0 · I09:** cadastro único PF/PJ por imobiliária, com dados pessoais/empresariais, contatos, representante e observações. Evitar duplicação por CPF/CNPJ normalizado; não misturar pessoas entre imobiliárias.
- **CAD-02 · P0 · I03/I09:** uma pessoa pode atuar como proprietário, locador, locatário, fiador, beneficiário ou representante; permitir múltiplos participantes no contrato. Distinguir propriedade, papel contratual e destino do repasse quando forem diferentes. Manter vínculo entre pessoa e lead quando o negócio vira locação.
- **CAD-03 · P0 · I03/I05/I09:** contas e beneficiários, banco/agência/conta/tipo/titular, percentuais de participação, vigência e trilha de alterações. Alteração da conta de destino exige revisão antes do próximo repasse.
- **CAD-04 · P0 · I01:** completar imóvel: endereço, CEP, número/complemento, condomínio, proprietário vinculado, quartos, suítes, banheiros, áreas, descrição, título e gestão das fotos. Preservar campos existentes ao editar.
- **CAD-05 · P0 · I01:** dados internos de inscrição imobiliária/IPTU, concessionária, instalação/medidor e administradora do condomínio. Modelar fornecedores genéricos, com CPFL e SAERP como exemplos; não publicar códigos internos na vitrine.
- **CAD-06 · P1 · I06/I09:** busca por pessoa, documento, telefone, email, código, imóvel, endereço e condomínio; filtros salvos, ordenação e paginação. Pesquisa por documento restrita a perfis autorizados.
- **CAD-07 · P0 · proposto:** importação com prévia, mapeamento, validação, deduplicação, relatório de rejeições e código legado. Não pressupor API ou exportação completa do fornecedor atual.

### Contratos e ciclo de vida

- **CON-01 · P0 · I02/I03/I05:** contrato com código, imobiliária, unidade/filial quando aplicável, imóvel e participantes vinculados. Não confundir filial com empresa independente.
- **CON-02 · P0 · I02/I03:** vigência, duração, vencimento mensal, regime de competência, cobrança de mês vencido/vincendo e proporcionalidade configurada. Definir expressamente “mês aberto”; não atribuir um comportamento por semelhança de rótulo.
- **CON-03 · P0 · I03/I05:** aluguel e alterações futuras; taxa de administração fixa ou percentual; taxa de locação separada, com base, beneficiário e forma de cobrança explícitos.
- **CON-04 · P1 · I03/I05:** isenção/carência com tipo, início/fim e alcance. “12 meses de isenção” não significa automaticamente 12 aluguéis gratuitos: pode tratar de multa, honorário ou outra regra.
- **CON-05 · P1 · I03/I04:** garantia com tipo, fiador/seguradora, dados relevantes, vencimento, documentos e alertas. Gestão de seguro-incêndio e fiança não implica venda ou integração com seguradora.
- **CON-06 · P1 · I03/I05:** índice de reajuste, data-base, periodicidade, histórico, prévia e aceite. Registrar fonte e período do índice; política para índice negativo, atrasado ou indisponível precisa ser definida.
- **CON-07 · P0 · I03/I06:** rascunho, ativo, encerrado/rescindido, aditivos e renovação com histórico. Ativar/encerrar contrato deve atualizar o contexto do imóvel de forma consistente; prevenir sobreposição indevida.
- **CON-08 · P1 · I02/I06:** lista com filtros, etiquetas, contadores, ordenação, checklists, impressão e ações individuais. Ações em lote somente depois de existir prévia de impacto e resultado por contrato.

### Encargos e cálculo mensal

- **CAL-01 · P0 · I02/I05/contexto anterior:** regras de aluguel, IPTU, condomínio, seguro e outros encargos com competência inicial/final, valor, periodicidade, parcelas, responsável pelo débito e destino do crédito.
- **CAL-02 · P0 · I02/I05:** separar despesa avulsa, recorrência e parcelamento. Mostrar parcela atual/total e impedir geração fora da vigência.
- **CAL-03 · P0 · contexto anterior/proposto:** exceção somente no mês; encerramento a partir de um mês; alteração futura de valor. Pedir motivo e mostrar os meses afetados antes de salvar.
- **CAL-04 · P0 · proposto:** prévia detalhada e memória de cálculo, sem duplicação ao recalcular ou executar simultaneamente. Arredondamento monetário definido e totais conferíveis.
- **CAL-05 · P0 · I02/I05:** lançar débito/crédito por participante e categoria; honorários da imobiliária separados de aluguel e valores de terceiros. Quem paga não define sozinho quem recebe.
- **CAL-06 · P1 · I05:** descontos, juros/multa, acréscimos e correções controlados; instrução de cobrança e lançamento econômico vinculados sem cobrar o mesmo ajuste duas vezes.
- **CAL-07 · P0 · proposto:** rascunhos recalculáveis, versões preservadas para competências revisadas e proteção de valores pagos. Alterar regra contratual não modifica silenciosamente um mês já fechado.

### Cobranças, pagamentos e repasses

- **FIN-01 · P0 · I03/I05:** cobrança por competência com vencimento, valor, itens, situação e histórico; distinguir contrato, parcela prevista e título bancário.
- **FIN-02 · P0 · I01/I03:** estados de registro, em aberto, parcial, pago, vencido, cancelamento solicitado, cancelado e estornado. “Baixa” deve ser desambiguada entre liquidação por pagamento e cancelamento/retirada do título.
- **FIN-03 · P1 · I01/contexto anterior:** boleto Sicredi, Pix associado ao título quando habilitado, identificação do convênio, retorno e conciliação. Informação manual permanece identificada como manual.
- **FIN-04 · P0 · I05:** correção de cobrança vinculada ao banco: solicitação, confirmação, falha e eventual substituição. Cobrança paga não é apagada para parecer que nunca existiu.
- **FIN-05 · P0 · I02/I03/I05:** previsão do repasse, conta/beneficiário, bruto, encargos, honorários, retenções aplicáveis e líquido. Suportar mais de um beneficiário e distribuição do arredondamento.
- **FIN-06 · P1 · I02/I05:** repasse manual com comprovante e prazo em dias úteis configurado, evento inicial definido e calendário aplicável. “Programado” não é “transferido”.
- **FIN-07 · P2 · I01:** transferência automática em etapa própria, com aprovação, limites, confirmação e reconciliação. A API de cobrança não deve ser tratada como autorização automática para transferir.
- **FIN-08 · P1 · I03/I04:** inadimplência por faixa de atraso, tentativas de contato, acordo/renegociação e encaminhamento jurídico. Jurídico é um acompanhamento independente do status de pagamento.
- **FIN-09 · P1 · I02/I04:** contas a pagar e despesas operacionais separadas dos encargos do contrato; fornecedor, competência, vencimento, pagamento e comprovante.
- **FIN-10 · P0 · proposto:** fechamento por competência e conta, saldo anterior, recebimentos, destinações, repasses, ajustes e saldo final; reabertura autorizada e auditada.
- **FIN-11 · P0 · A01:** verificar boleto antes de entregar: título confirmado, beneficiário, valor/vencimento e linha digitável/código de barras consistentes; QR Pix quando essa modalidade estiver confirmada. Documento incompleto vira erro recuperável. Segunda via reutiliza o título vigente, sem registrar outra obrigação.
- **FIN-12 · P1 · A01/proposto:** geração em lote com prévia, progresso e resultado individual; retomada de falhas sem repetir os sucessos. Separar erro bancário, erro na composição do documento e falha de envio; indicar ação ao operador e guardar identificadores para diagnóstico.

### Documentos e fiscal

- **DOC-01 · P0 · I03/I05:** arquivos privados vinculados a pessoa, imóvel ou contrato, com tipos extensíveis, versão, autor, data e acesso. RG/CPF, contratos, vistorias e comprovantes são exemplos, não uma lista fechada.
- **DOC-02 · P1 · I01/I05:** demonstrativo do locatário, recibo após pagamento, prestação de contas do proprietário e comprovante do repasse como documentos distintos.
- **DOC-03 · P1 · I01/I02:** NFS-e vinculada à remuneração do serviço; emissor, tomador, configuração fiscal, situação, número/chave, XML/PDF e protocolo quando disponíveis. Começar com vínculo de emissão externa; automatizar após homologação.
- **DOC-04 · P1 · I02:** retenção de IR e demais parâmetros fiscais conforme o caso validado; não aplicar universalmente “não retém imposto” porque aparece em um contrato da referência.
- **DOC-05 · P2 · proposto:** modelos de contrato, aditivos e assinatura eletrônica, com versão do modelo e evidência de assinatura. Não há prova de assinatura eletrônica nas imagens.

### Ocorrências e atendimento

- **OCO-01 · P1 · I03/I08:** central de ocorrências por contrato/imóvel, categoria, título, responsável, prioridade, situação, data de retorno e atraso. Tipos incluem manutenção, IPTU, água e descontos.
- **OCO-02 · P1 · I03/I08:** linha do tempo com comentários, fotos, vídeos e anexos; registro de autoria, data e destinatário; retorno e resolução documentados.
- **OCO-03 · P0 · I03/I08:** visibilidade por mensagem/anexo: interna, proprietário, locatário ou ambos. Resposta compartilhada não pode incluir automaticamente histórico interno.
- **OCO-04 · P1 · I08:** lembretes, fila “hoje/atrasadas”, atribuição e acompanhamento até encerramento. Reabertura mantém a conversa anterior.
- **OCO-05 · P2 · proposto:** orçamento, prestador, aprovação e execução de manutenção, vinculando custo/ressarcimento à cobrança somente após revisão.

### Comunicação, gestão e expansão

- **COM-01 · P1 · I01/I05/I08:** envio de boleto, demonstrativo, nota e atualização de ocorrência por email, com modelo, destinatários revisados, registro de envio/falha e reprocessamento sem duplicação.
- **COM-02 · P2 · proposto:** área do proprietário e locatário para consultar os próprios documentos, cobranças e ocorrências. As imagens pedem visibilidade/compartilhamento, mas não comprovam a necessidade de portal completo no primeiro pacote.
- **COM-03 · P2 · proposto:** WhatsApp integrado com provedor e preferências de contato; aproveitar links manuais existentes enquanto não houver integração.
- **GES-01 · P1 · I04/I07:** painel da carteira por mês: contratos, receita própria, valores administrados, inadimplência, repasses, despesas e vencimentos críticos.
- **GES-02 · P1 · I04/I06:** alertas acionáveis para reajuste, renovação, garantia, seguro, pendência documental e cobrança; o clique deve abrir a lista filtrada correspondente.
- **GES-03 · P1 · I07:** recebido/vencido por período, fontes de movimentação, proprietários/locatários e exportação; todo indicador com definição, período e composição consultável.
- **GES-04 · P2 · I04/I06/proposto:** assistente para localizar contratos, resumir ocorrências e sugerir ações após a base estar confiável. Operações financeiras precisam de revisão explícita; não interpretar os atalhos “em breve” como funcionalidades comprovadas.
- **BASE-01 · P0 · proposto:** isolamento por imobiliária, permissões por função e auditoria de mudanças em contratos, valores, documentos, regras, contas e confirmações.
- **BASE-02 · P0 · proposto:** rotina segura no servidor para integrações, fila de tarefas, repetição controlada, monitoramento e conciliação. Segredos fora do navegador.
- **BASE-03 · P0 · proposto:** migração assistida, exportabilidade, restauração testada e publicação incremental com recursos habilitados apenas para o piloto.
- **BASE-04 · P0 · A01/proposto:** estados de carregamento/erro/vazio explícitos, mensagens úteis, monitoramento de falhas e recuperação. O painel não deve apresentar consulta que falhou como carteira zerada ou operação concluída.

## 5. Regras que precisam ser desenhadas antes da automação

### Competência, vencimento e proporcional

Guardar separadamente mês de referência, intervalo cobrado, data de vencimento, pagamento e repasse. Um aluguel referente a julho pode vencer em agosto. A descrição “mês vencido/mês aberto” da tela precisa de confirmação funcional.

A proporcionalidade permanece **a definir**. Recomendação: configurável por contrato, com mês integral ou dias reais e uma memória de cálculo. Base comercial de 30 dias só deve existir se houver necessidade contratual validada. O exemplo sem proporcional prova que uma regra única obrigatória não atenderia todos os casos apresentados. Isenções, início no meio do mês e encerramento devem ser avaliados separadamente.

### Encargos com vigência e autonomia

O campo IPTU do imóvel é informação cadastral. A regra de cobrança guarda quem paga, quem recebe, período e parcelamento. Janeiro de um ano não pode ser inferido de um texto sem ano.

Uma exceção em novembro não encerra a regra de janeiro. Encerrar a regra impede futuras parcelas no alcance indicado. Se já houver cobrança no banco, a interface mostra a atualização pendente até confirmação; se houver pagamento, utiliza ajuste/estorno e preserva o original.

### Honorários e destinações

Exemplo de I02: aluguel R$ 900 + condomínio R$ 200 + seguro R$ 6,06 = R$ 1.106,06 de cobrança, **se os três forem devidos integralmente na mesma competência**. Administração de 6% sobre apenas R$ 900 = R$ 54. Nesse cenário, se aluguel e condomínio forem integralmente creditados ao proprietário, sua previsão seria R$ 900 + R$ 200 − R$ 54 = R$ 1.046. A diferença de R$ 60,06 reúne administração e seguro; o crédito do seguro à imobiliária não comprova que todo ele seja receita própria, pois pode ter destino posterior à seguradora. A prévia precisa registrar essa destinação.

No exemplo manuscrito, 6% de R$ 4.725 = R$ 283,50, caso a base seja o aluguel. Uma taxa de locação de 100% poderia representar R$ 4.725 nessa base, mas isso é uma hipótese a confirmar, não uma configuração padrão. Deve ficar explícito de quem é descontada, quando e em quantas parcelas.

### Repasse, pagamento parcial e feriados

“Três dias úteis após pagamento” exige definir o marco: pagamento informado, liquidação confirmada ou disponibilidade do crédito. A tela deve expor previsão e confirmação. Tratamento de pagamentos parciais, estornos, repasse já realizado e garantia de aluguel exige política própria. O material mostra “sem repasse garantido”; a existência da opção não autoriza a Zimob a oferecer garantia financeira.

### Datas, privacidade e rastreabilidade

Validar datas impossíveis, duração, sobreposição e vinculação dos participantes. Mensagens privadas devem permanecer privadas em notificações, exportações e portais. Alterações financeiras guardam antes/depois, autor e motivo. Documentos e mídias restritas não usam o endereço público das fotos dos anúncios.

## 6. Alternativas de desenvolvimento

**A — Cadastro e prévia isolados:** entrega inicial menor, útil para validar cálculo, mas mantém atendimento, documentos e operação financeira dispersos. Serve como primeira fatia de testes, não como substituição do sistema do cliente.

**B — Evolução por fluxo operacional, recomendada:** cadastros → contratos/cálculo → atendimento/documentos → fechamento assistido → integrações → automação. Cada etapa entrega algo verificável e mantém rastreabilidade desde o começo.

**C — Reproduzir todas as telas e integrar tudo de uma vez:** amplia dependências de banco, fiscal, migração e comunicação antes de validar as regras básicas. Torna difícil descobrir se uma divergência veio do contrato, do cálculo, da importação ou da integração.

O desenho visual deve seguir a identidade da Zimob. O objetivo é reproduzir capacidades úteis e resolver as dores do cliente; as capturas não precisam virar uma cópia da interface do fornecedor.

## 7. Etapas, dependências e critérios de conclusão

### Etapa 0 — Regras e amostras de aceite

**Prioridade:** P0. **Depende de:** material recebido e acesso ao código, já disponíveis.

Consolidar glossário, proporcionalidade, taxa de locação, isenção, débito/crédito, repasse e regras de competência. Obter exportação de exemplo e três a cinco contratos anonimizados que cubram casos normais e exceções. Definir permissões e modelos dos quatro documentos financeiros. Iniciar levantamento de habilitação bancária/fiscal enquanto a base é construída.

**Saída:** exemplos com resultado esperado, campos obrigatórios definidos e pontos ainda bloqueados identificados. Dúvidas fiscais/bancárias não impedem a implementação dos cadastros independentes.

### Etapa 1 — Pessoas, imóveis completos e proteção dos dados

**Prioridade:** P0. **Depende de:** etapa 0 para os campos e papéis.

Entregar CAD-01 a CAD-05, base de busca CAD-06, BASE-01 e armazenamento privado de DOC-01. Corrigir preservação do endereço existente. Separar dados de anúncio dos dados internos. Prever contas e beneficiários sem habilitar transferências. Preparar importação CAD-07 com prévia.

**Saída:** uma pessoa pode participar de vários contratos sem cadastro duplicado; imóvel conserva o endereço completo; códigos internos e documentos não aparecem na vitrine; usuário de outra imobiliária não consulta os registros.

### Etapa 2 — Contratos e motor de cálculo

**Prioridade:** P0/P1. **Depende de:** etapa 1.

Entregar CON-01 a CON-07 e CAL-01 a CAL-07: vínculos, vigência, aluguel, taxas, isenções, garantias, reajustes com revisão, encargos, parcelamento, exceções e prévia. Criar lista e detalhe iniciais do contrato. Registrar histórico antes de permitir mudanças.

**Saída:** IPTU começa exatamente no período configurado; retirar um mês não encerra os seguintes; encerrar a regra impede novas parcelas; duas gerações simultâneas não duplicam itens; totais são explicáveis. Nenhuma prévia é apresentada como boleto bancário ou pagamento.

### Etapa 3 — Ocorrências, documentos e rotina da equipe

**Prioridade:** P1, com controle de visibilidade P0. **Depende de:** etapas 1 e vínculo básico da etapa 2.

Entregar OCO-01 a OCO-04, completar DOC-01 e CON-08: central global, conversa, responsável, retorno, mídia privada, checklists, etiquetas e histórico. Pode avançar em paralelo ao refinamento do cálculo depois dos contratos e permissões existirem.

**Saída:** manutenção aparece em “hoje/atrasadas”; funcionário registra retorno e evidência; proprietário recebe apenas o conteúdo destinado a ele; nota interna nunca acompanha uma resposta externa. Primeiro envio automático fica condicionado à etapa 7.

### Etapa 4 — Cobrança e repasse manual assistido

**Prioridade:** P0/P1. **Depende de:** cálculo validado da etapa 2 e documentos da etapa 3.

Entregar FIN-01, FIN-02, FIN-04 a FIN-06, FIN-09/10 e DOC-02: gerar competência revisada, registrar recebimento manual identificado, pagamento parcial/estorno, previsão de repasse, confirmação manual com comprovante, demonstrativos e fechamento. Planejar a estrutura de inadimplência FIN-08.

**Saída:** recebido = destinações + saldo, com todos os ajustes documentados; pagamento parcial não produz quitação total; previsão não é apresentada como repasse realizado; reabertura do mês preserva auditoria. A versão pode apoiar a operação, mas ainda exige conciliação humana.

### Etapa 5 — Piloto, importação e painel da carteira

**Prioridade:** P0 para migração, P1 para gestão. **Depende de:** etapas 1 a 4.

Entregar CAD-07, BASE-03/04 e GES-01 a GES-03: importação repetível, contratos/participantes, regras futuras, saldo de abertura, referências dos títulos existentes e documentos conforme disponibilidade; painel mensal, filtros e alertas. Executar um ciclo de comparação com o sistema atual, mantendo um único emissor de cobrança por contrato. O painel completo não deve bloquear a prioridade bancária; começar com os indicadores necessários para conferir o piloto.

**Saída:** amostra reconciliada pelo cliente; diferença de valor/cadastro vira pendência, nunca ajuste silencioso; repetir importação não duplica; data de corte e títulos que continuam no sistema antigo estão definidos. As telas com 135 contratos orientam o piloto, sem substituir inventário real de migração.

### Etapa 6 — Sicredi e conciliação

**Prioridade:** P1. **Depende de:** etapa 4, piloto de dados e habilitação externa; BASE-02.

Entregar FIN-03 e FIN-11/12, completar FIN-04 e conciliação: registro, consulta, alteração/baixa, Pix associado quando disponível, eventos do banco e verificação periódica. Usar convênio e conta de cada imobiliária. Tratar confirmação perdida, eventos repetidos e pagamento durante cancelamento/substituição. Incluir segunda via do mesmo título, validação da representação do boleto e recuperação de lotes. Pode avançar junto à etapa 5 após o fechamento assistido e a validação dos dados mínimos.

**Saída:** repetição não cria segundo título; confirmação bancária atualiza o correto; evento duplicado não duplica recebimento/repasse; título cancelado no sistema corresponde à confirmação do banco; boleto sem código de barras não é enviado como concluído. A passagem para operações reais exige piloto com escopo definido.

### Etapa 7 — Comunicação rastreada e NFS-e

**Prioridade:** P1. **Depende de:** documentos/destinatários e infraestrutura segura; fiscal validado para cada emitente.

Entregar COM-01 e DOC-03/04: fila de envio, modelos, tratamento de falhas, envio de demonstrativos e documentos; vínculo de nota externa e conector de emissão/consulta/cancelamento conforme o emissor habilitado. Os dois fluxos podem ser desenvolvidos separadamente: email não deve esperar toda a cobertura fiscal nacional.

**Saída:** falha de email pode ser corrigida sem duplicar emissão fiscal; só uma nota autorizada aparece como emitida; resposta fiscal perdida é consultada antes de reenviar; rejeição permanece visível; cada imobiliária usa sua configuração e seus documentos.

### Etapa 8 — Repasses automáticos e evolução operacional

**Prioridade:** P2. **Depende de:** fechamento e conciliação estáveis, acordo de operação e integração de pagamento habilitada.

Entregar FIN-07, ampliar FIN-08 e OCO-05: aprovação de transferência, beneficiário verificado, limites, data programada, retorno e conciliação; acordos/jurídico e manutenção com prestadores/aprovação de orçamento.

**Saída:** uma aprovação não gera duas transferências; alteração de conta é revisada; transferência rejeitada não aparece como paga; estorno após repasse vira exceção a tratar; garantia de aluguel permanece produto separado.

### Etapa 9 — Portais, assinatura e assistência inteligente

**Prioridade:** P2. **Depende de:** dados e permissões estáveis.

Entregar COM-02/03, DOC-05 e GES-04: acesso de proprietário/locatário, documentos e acompanhamento, assinatura integrada, comunicação adicional e assistente de consulta/sugestão. Expansão de seguradoras e filiais pode entrar conforme a demanda validada.

**Saída:** cada usuário externo vê somente seus vínculos e mensagens; assinatura tem evidência; assistente indica a origem da informação e não executa movimentação financeira sem revisão.

### Como usar a sequência

Primeira entrega: etapas 1–3, com critérios da etapa 0 resolvidos no que afeta o cálculo. Primeira operação mensal assistida: etapa 4. Primeira substituição controlada do sistema anterior: etapa 5, conforme funções indispensáveis ao piloto; integrações ainda ausentes podem exigir convivência. Automação bancária/fiscal: etapas 6–7. Expansão: etapas 8–9.

Não há prazo fechado responsável antes de definir regras, qualidade da exportação, disponibilidade de homologação e capacidade da equipe. Os maiores fatores de esforço são o cálculo financeiro e sua auditoria, a migração de saldos/títulos e as integrações. Cada etapa deve ser estimada após o detalhamento, separando desenvolvimento de espera por terceiros.

## 8. Organização técnica proposta

Manter React/Vite e Supabase. Ampliar por domínios próprios: pessoas/papéis/contas; imóveis/dados internos; contratos/participantes/versões/garantias; regras/exceções/competências/itens; cobranças/eventos/pagamentos; destinações/repasses/fechamentos; ocorrências/mensagens/anexos; documentos fiscais; notificações; auditoria e operações externas.

As regras que determinam valor e permissão devem ser verificadas no servidor, não apenas no formulário. Cada operação composta precisa ser consistente: ativação do contrato, geração mensal, confirmação de pagamento e distribuição entre beneficiários. Usar valores monetários exatos, identificadores únicos para impedir duplicação e versões de regra para reproduzir o passado.

Para integrações, introduzir execução segura no servidor, fila durável, tentativas com limite, consulta após resposta incerta e painel de falhas. Validar requisitos de conectividade/certificados antes de escolher definitivamente o ambiente de execução. O frontend pode continuar na hospedagem atual.

Na interface, adicionar Pessoas, Contratos e Ocorrências; organizar Financeiro em cobranças, repasses, despesas, conciliação e fiscal conforme forem entregues. O detalhe do contrato reúne visão geral, encargos, competências, cobranças, repasses, ocorrências, documentos e histórico. Ações em lote mostram prévia e resultado individual, com limites de permissão.

## 9. Integrações verificadas e limites reais

O Sicredi documenta contratação de Cobrança via cooperativa, código de beneficiário e configuração técnica, incluindo habilitação para modalidade híbrida. O código de acesso é por conta. A documentação informa que webhook e consulta v2 de Cobrança não têm sandbox; reservar validação controlada para esses pontos. Isso é dependência de implantação, não motivo para adiar os cadastros. [Guia oficial de acesso](https://developers.sicredi.com.br/public/docs/como-obter-acesso-%C3%A0-api-de-cobran%C3%A7a).

Receber cobrança e executar pagamento são fluxos de integração distintos. A arquitetura deve preservar essa separação antes de automatizar repasses. [Visão dos produtos de API Sicredi](https://developers.sicredi.com.br/public/docs/general-information).

A documentação nacional de NFS-e possui manuais de contribuintes, APIs, esquemas e anexos próprios, sujeitos a atualização. Planejar configuração por emitente e homologação do caminho aplicável, sem prometer cobertura automática porque um município do piloto funcionou. As imagens citam Ribeirão Preto; o contexto anterior usou São Paulo apenas como exemplo. Confirmar o município real de cada emitente. [Documentação atual de NFS-e](https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/documentacao-atual/documentacao-atual).

Taxas, retenções, base de serviço, momento de emissão, destinatário fiscal e tratamento de valores de terceiros são definições a validar com o responsável fiscal. O plano não fixa alíquotas nem transforma o valor integral do boleto em base fiscal.

## 10. Cenários mínimos de aceite

1. CPF/CNPJ normalizado evita duplicação dentro da imobiliária sem expor cadastro de outra empresa.
2. Pessoa participa de mais de um contrato com papéis e contas corretos.
3. Editar título/foto do imóvel preserva rua, número, complemento e CEP existentes.
4. Vitrine não retorna inscrições internas, contas, documentos nem mensagens privadas.
5. Contrato inválido/sobreposto é rejeitado de acordo com a política aprovada; ativação preserva consistência do imóvel.
6. Proporcional e integral produzem resultados aprovados em fevereiro, mês de 30/31 dias e ano bissexto.
7. IPTU com início em janeiro não aparece antes, inclusive após recálculo.
8. Exceção em um mês não encerra recorrência; encerramento impede as parcelas futuras correspondentes.
9. Parcelamento termina no número correto; reexecução e concorrência não duplicam.
10. Taxa administrativa, taxa de locação e isenção afetam apenas suas bases, participantes e períodos.
11. Dois beneficiários recebem valores cuja soma fecha o líquido, inclusive centavos residuais.
12. Atualização futura não reescreve cobranças pagas ou demonstrativos já fechados.
13. Pagamento parcial não gera recibo de quitação total nem repasse integral indevido.
14. Dias úteis atravessando fim de semana/feriado seguem o calendário e marco contratados.
15. Comentário interno e seus anexos não aparecem em email/portal/exportação externa.
16. Data inválida é rejeitada; ocorrência vencida aparece na fila do responsável.
17. Importar o mesmo lote duas vezes não duplica contrato, saldo ou título.
18. Timeout após emissão consulta o título antes de repetir; evento bancário repetido não duplica baixa por pagamento.
19. Cancelamento pendente não aparece como cancelamento concluído; pagamento concorrente é tratado.
20. Liquidação por Pix associado e informação posterior do boleto conciliam uma única obrigação.
21. NFS-e rejeitada não aparece como autorizada; reenvio de email não cria outra nota.
22. Repasse programado, aprovado, enviado e confirmado são distinguíveis; erro permite recuperação controlada.
23. Estorno após fechamento/repasse mantém o histórico e gera pendência rastreável.
24. Toda métrica financeira abre sua composição e reconcilia com os lançamentos do período.
25. Segunda via conserva o título vigente; falha de código de barras impede entrega enganosa e permite regenerar o documento.
26. Lote com falha em parte dos contratos retoma apenas os itens pendentes, sem registrar títulos duplicados.
27. Falha de consulta apresenta erro e tentativa de recuperação, sem transformar o saldo ou a carteira em zero.

## 11. Decisões pendentes, por momento

**Antes do cálculo:** proporcionalidade; significado de mês aberto; competência versus vencimento; base e pagador da taxa de locação; objeto dos 12 meses de isenção; aplicação de reajuste; destinação de cada encargo; tratamento de início/fim de contrato e multa de rescisão.

**Antes do fechamento assistido:** marco para três dias úteis; calendário; recebimento parcial; priorização de destinações; múltiplos beneficiários; descontos, juros, tarifas e estorno; formato do demonstrativo e quem aprova alterações.

**Antes de integrar:** titularidade e habilitação Sicredi; convênios por imobiliária; canal fiscal/município/regime/serviço; formato e disponibilidade da exportação legada; provedor de email e remetente; evidências de homologação. Não solicitar segredos por chat.

**Antes de expandir:** quais usuários externos precisam de acesso; regras de manutenção/orçamento; assinatura; filiais; seguradoras; WhatsApp; limites de transferência automática e escopo do assistente.

## 12. Próximo pacote de desenvolvimento recomendado

Detalhar e implementar a fundação de pessoas/imóveis e contratos, com os cenários reais do cliente como critérios de aceite. A decisão sobre proporcionalidade permanece em aberto; nenhum padrão financeiro foi aprovado apenas pela confirmação de continuar o módulo.

O maior ganho competitivo está em quatro capacidades: explicar o cálculo antes de cobrar; corrigir vigências sem suporte; mostrar quem deve agir em cada pendência; e distinguir previsão de confirmação em toda a operação. Esses pontos atendem às referências e reduzem os problemas relatados.
