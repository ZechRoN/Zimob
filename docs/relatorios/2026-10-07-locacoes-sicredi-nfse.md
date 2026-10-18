# Zimob — análise de locações, cobrança Sicredi e NFS-e

Data: 7 de outubro de 2026. Requisito confirmado: SaaS com abrangência nacional, usando São Paulo/SP como exemplo, sem restringir a emissão a esse município. Escopo: análise da transcrição fornecida, inspeção do código local e consulta à documentação oficial. Não houve alteração funcional nem emissão de cobranças ou notas.

## 1. Conclusão executiva

O pedido não é apenas um botão de nota fiscal. É um módulo de administração de locações: contrato, encargos por competência, cobrança bancária, conciliação, prestação de contas ao proprietário e documento fiscal do serviço da imobiliária.

A recomendação é construir a base contratual e as regras mensais antes de automatizar boletos e NFS-e. Se o sistema calcular errado o IPTU, a integração bancária apenas enviará o erro mais rapidamente.

As prioridades são: impedir cobranças fora da vigência; receber na conta da imobiliária vinculada ao Sicredi, sem carteira financeira da plataforma; permitir correções auditáveis pelo operador; separar valores de terceiros da receita própria; e só declarar pagamento, repasse ou emissão fiscal após a confirmação correspondente.

## 2. O que a transcrição demonstra — e o que é hipótese

O cliente relata duas dores independentes. A primeira é uma cadeia de recebimento que passa por uma conta intermediária, seguida de transferência à sua conta. Ele estima de três a cinco dias mais um ou dois dias. Esses prazos são relato do cliente, não medição nem garantia do fornecedor.

A segunda é a cobrança antecipada e recorrente de IPTU que deveria começar somente em janeiro. Mesmo após a tentativa de remoção, o valor reaparece e depende de suporte, segundo o relato, por dez a quinze dias.

Possíveis causas técnicas: apagar a parcela sem desativar a regra que a gera; copiar o último boleto em vez de recalcular a competência; ignorar a data inicial do encargo; ou aplicar uma configuração antiga já programada. São hipóteses: não temos acesso ao sistema do outro fornecedor para confirmar a causa.

## 3. Situação atual da Zimob

A inspeção encontrou:

- Cadastro de imóvel com preço, IPTU, condomínio, dados básicos do proprietário e status disponível/reservado/vendido/alugado/inativo.
- CRM, visitas e propostas para a etapa comercial.
- Financeiro com receitas, custos e comissões registrados manualmente.
- Isolamento por imobiliária e permissões já existentes no Supabase.

Não foram encontrados, no esquema e nas rotas analisados: contrato de locação com proprietário e locatário vinculados; regras de encargos com início/fim; geração de parcelas por competência; registro e baixa de boletos Sicredi; conciliação bancária; prestação de contas e confirmação de repasses; integração de NFS-e.

Marcar um imóvel como “alugado” hoje não cria esse conjunto de controles. O campo IPTU do cadastro também não deve ser usado sozinho como instrução de cobrança mensal: ele não expressa início, fim, periodicidade, parcelas, responsabilidade contratual ou se o valor informado é anual ou mensal.

Evidências locais: supabase/migrations/202610050001_schema.sql (property, revenue, operational_cost, commission) e src/routes/app.financeiro.tsx. A análise descreve o código local; não constitui auditoria contábil do banco em produção.

## 4. Fluxo recomendado

1. Cadastrar imóvel, proprietário e locatário como registros vinculados, com os dados necessários ao contrato e documentos.
2. Criar o contrato: vigência, aluguel, vencimento, competência, taxa administrativa, reajuste, encargos e respectivos responsáveis.
3. Ativar o contrato e atualizar o status do imóvel na mesma operação consistente. Encerramento e renovação devem ter regras próprias, preservando o histórico.
4. Gerar a prévia da competência com a discriminação dos itens, antes de registrar uma cobrança bancária.
5. Revisar e registrar boleto no convênio Sicredi da imobiliária. Quando habilitado, usar boleto híbrido com QR Code Pix associado ao mesmo título.
6. Entregar boleto e demonstrativo da cobrança ao locatário. Antes de pagar, esse demonstrativo não é recibo de quitação.
7. Confirmar a liquidação por informação do banco e conciliar os valores. Emitir recibo de pagamento somente após a confirmação, com tratamento para pagamentos parciais e estornos.
8. Apurar o saldo devido ao proprietário, separar retenções e valores destinados a terceiros e emitir a prestação de contas.
9. Registrar o repasse com comprovante ou confirmação bancária. “Repasse previsto” e “repasse realizado” precisam ser estados distintos.
10. Emitir ou vincular a NFS-e do serviço, no momento fiscal aplicável. Esse momento deve ser definido pela configuração fiscal validada, não presumido como idêntico à data do pagamento do boleto.

## 5. Exemplo financeiro: não misturar as duas taxas

No exemplo, a cobrança ao locatário é R$ 2.000 de aluguel + R$ 100 de IPTU + R$ 30 de outra taxa = R$ 2.130.

Já a administração de R$ 50 aparece como desconto do proprietário: R$ 2.000 − R$ 50 = R$ 1.950. Ela não deve ser somada automaticamente ao boleto do locatário.

Os R$ 100 de IPTU e os R$ 30 adicionais não desaparecem: devem ter destinação e responsabilidade registradas. Ainda não sabemos quem recebe esses R$ 30, qual serviço representam nem se integram a remuneração da imobiliária. Tampouco sabemos se o IPTU será pago pela imobiliária ou repassado ao proprietário. Portanto, R$ 1.950 é o líquido da parcela de aluguel sob essa hipótese, não necessariamente o total definitivo da prestação de contas.

O valor total creditado na conta bancária não pode virar automaticamente receita própria da imobiliária. O sistema precisa separar aluguel de terceiros, encargos, honorários, tarifas e saldo a repassar.

Exemplo de vigência, assumindo que os R$ 30 sejam devidos todos os meses e que o IPTU comece na competência janeiro: outubro, novembro e dezembro têm cobrança de R$ 2.030; janeiro tem R$ 2.130. Se “a partir de janeiro” se referir ao vencimento e não à competência, o cálculo muda: essa convenção precisa constar no contrato.

## 6. Como impedir o IPTU de reaparecer

Cada regra de encargo deve guardar: contrato; tipo; valor fixo ou percentual e sua base; competência inicial; competência final ou número de parcelas; periodicidade; responsável; destino do valor; status; e versão.

A tela deve oferecer ações diferentes e explícitas:

- “Retirar somente desta competência”: cria uma exceção para o mês selecionado e mantém a regra futura.
- “Encerrar a partir desta competência”: impede novas parcelas a partir da data escolhida.
- “Alterar valor a partir de…”: cria uma nova versão com vigência definida.
- “Programar início”: mostra a primeira competência e os próximos meses antes de confirmar.

A geração mensal deve consultar regras e exceções válidas para a competência, nunca simplesmente copiar o boleto anterior. Uma combinação única de contrato, competência, regra e tipo de parcela evita duplicação. Valores monetários devem usar centavos inteiros ou decimal exato, com arredondamento definido.

Antes de salvar, mostrar o efeito: “IPTU retirado de novembro; permanecerá programado para janeiro”, ou “IPTU encerrado a partir de novembro; não será gerado nos próximos meses”. Registrar usuário, data, motivo, antes e depois.

Rascunho pode ser recalculado. Cobrança já registrada no banco exige comando compatível de alteração/baixa ou substituição, com confirmação do banco e vínculo entre versões. Não apresentar como cancelada enquanto a baixa está pendente. Cobrança paga não deve ser apagada: correções exigem ajuste ou estorno documentado. Reemissão precisa considerar a possibilidade de o título original ter sido pago durante a operação.

## 7. Sicredi: caminho para reduzir a intermediação

A documentação oficial oferece API de Cobrança e modalidades tradicional e híbrida. O acesso exige contratação/habilitação junto à cooperativa, código de beneficiário e configuração técnica. A hipótese recomendada é usar o convênio vinculado à conta da própria imobiliária, sem custodiar dinheiro em conta da Zimob. Conta de liquidação, tarifas e condições precisam ser confirmadas com o gerente. [Guia oficial de acesso](https://developers.sicredi.com.br/public/docs/como-obter-acesso-%C3%A0-api-de-cobran%C3%A7a).

A API documenta boleto híbrido com QR Code Pix. Também registra uma restrição importante: certos campos de início de juros/multa convertem a cobrança em boleto normal. O sistema deve conferir a resposta efetiva antes de exibir “boleto com Pix”. [Cadastro de boleto](https://developers.sicredi.com.br/public/reference/cadastrarboleto).

Integração direta elimina a etapa de saque da carteira intermediária, mas não permite prometer liquidação instantânea de boleto. O prazo real depende do meio de pagamento e do contrato bancário. O recebimento na conta da imobiliária também não equivale ao repasse automático ao proprietário.

Para confiabilidade, projetar identificador interno único por cobrança, consulta após timeout antes de repetir emissão, reconciliação periódica e processamento de notificações repetidas ou fora de ordem sem duplicar pagamentos. A documentação alerta que webhook e consulta v2 não dispõem de sandbox: a homologação deve prever esse limite e um piloto controlado autorizado. [Guia de ambientes](https://developers.sicredi.com.br/public/docs/como-obter-acesso-%C3%A0-api-de-cobran%C3%A7a).

Como alternativa à API, avaliar remessa/retorno CNAB, com homologação bancária. Essa opção continua exigindo confirmação do registro e importação dos retornos; gerar PDF ou código de barras isoladamente não comprova que a cobrança foi registrada. [Guia CNAB Sicredi](https://developers.sicredi.com.br/public/docs/getting-started-cnabs-400-billing).

## 8. Nota fiscal: documento do serviço, não do saldo do boleto

Separar quatro documentos: boleto/demonstrativo de cobrança; recibo após pagamento; prestação de contas do proprietário; NFS-e autorizada do serviço da imobiliária. Um PDF produzido pela Zimob não se torna nota fiscal por receber esse título.

A LC 116 inclui administração de bens e negócios de terceiros na lista de serviços. No exemplo, os R$ 50 são o candidato inicial à remuneração do serviço administrativo, se essa for a natureza contratada. Não configurar NFS-e de R$ 2.130 ou R$ 1.950 por simples associação ao boleto ou ao repasse. Quem é o tomador, qual a base tributável, como tratar os R$ 30 e quais códigos/retenções se aplicam devem ser validados pelo contador e pelas regras do município. [LC 116, item 17.12](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp116.htm).

O Sistema Nacional documenta envio de DPS, validação e geração de NFS-e, além de consulta e eventos. A escolha do canal aplicável à imobiliária depende de seu município, enquadramento e emissor utilizado. A integração deve seguir os leiautes vigentes e requisitos de autenticação/certificado, sem presumir que todas as empresas usam o mesmo caminho. [Documentação atual de produção](https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/documentacao-atual/documentacao-atual) e [manual do contribuinte](https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/documentacao-atual/manual-contribuintes-emissor-publico-api-sistema-nacional-nfs-e.pdf).

Guardar identificador da operação, situação, retorno oficial, número/chave, XML e representação autorizada quando disponíveis. Falhas e rejeições devem aparecer para o operador. Após timeout, consultar a situação antes de reenviar. Cancelamento/substituição fiscal segue as regras do emissor, separado de cancelar um boleto.

Alternativa inicial: gerar demonstrativo e resumo dos serviços, permitir emissão manual no portal oficial e vincular a nota emitida ao contrato/competência. Isso não deve ser anunciado como emissão automática integrada.

## 8.1. Abrangência nacional e exemplo de São Paulo/SP

A Zimob deve oferecer uma experiência única, mas escolher a integração fiscal conforme estabelecimento emissor, CNPJ, município (código IBGE), enquadramento tributário, serviço e vigência das regras. O município do imóvel ou do locatário, isoladamente, não determina o canal emissor. Cada imobiliária emite suas notas como prestadora; a nota da assinatura cobrada pela Zimob é outra operação, com outro prestador.

Não basta selecionar a UF nem supor uma API única para qualquer contribuinte. São Paulo informa que mantém seu emissor municipal e integração por webservice, com documentação própria. Por outro lado, a comunicação federal da Resolução CGSN 189/2026 determina o Emissor Nacional para ME/EPP optantes pelo Simples Nacional a partir de 1º de setembro de 2026. Portanto, mesmo no exemplo São Paulo/SP, a escolha deve considerar o regime e a regra aplicável à data da emissão, e não fixar “toda empresa de São Paulo usa o sistema municipal”. [Orientação de São Paulo](https://notadomilhao.sf.prefeitura.sp.gov.br/reforma-tributaria/) e [comunicado federal sobre o Simples Nacional](https://www.gov.br/nfse/pt-br/noticias/nfs-e-e-simples-nacional-obrigatoriedade-de-emissao-atraves-do-emissor-nacional).

A prefeitura também disponibiliza documentação para os leiautes relacionados à reforma tributária. Os campos fiscais e suas validações precisam ser versionados, inclusive quando houver requisitos de ISS, IBS e CBS, sem alíquotas universais embutidas no código. O contador valida o enquadramento de cada imobiliária. [Documentação técnica de São Paulo](https://notadomilhao.sf.prefeitura.sp.gov.br/manuais-reforma-tributaria/).

Arquitetura proposta: interface Zimob → serviço fiscal interno → conector compatível → emissor autorizado. O núcleo usa um modelo comum de serviço, tomador, valores e situações; cada conector traduz o leiaute, autenticação e eventos. O cadastro deve informar “não configurado”, “em homologação”, “habilitado” ou “indisponível”, separando situação cadastral de falha temporária do emissor.

Há duas estratégias. Integração própria com o Emissor Nacional e conectores municipais dá maior controle, mas exige manutenção contínua. Um provedor fiscal pode centralizar conectores e atualizações, mas adiciona custo, dependência e tratamento de dados por terceiro. A escolha deve comparar cobertura efetiva, emissão/consulta/cancelamento/substituição, exportação de XML, certificados, limites, histórico de disponibilidade e custo por CNPJ/nota. Não foi selecionado ou contratado fornecedor nesta análise.

Recomendo preservar a possibilidade de trocar o conector fiscal sem reescrever contratos e cobranças. Um provedor fiscal não precisa receber nem reter o dinheiro dos aluguéis: a cobrança pode continuar diretamente no Sicredi da imobiliária.

“Qualquer município” é o objetivo do produto, não uma cobertura já comprovada. Manter uma matriz de municípios/regimes/operações homologados e habilitar emissão automática apenas quando a combinação estiver validada. Onde não estiver, permitir o registro da nota emitida no portal competente, com indicação clara de emissão externa. Nunca apresentar um PDF local como nota autorizada nem fazer essa substituição silenciosamente.

O piloto em São Paulo valida uma combinação real; não prova cobertura nacional. O aceite nacional acrescenta: duas imobiliárias em municípios diferentes não compartilham credenciais; troca de regime usa a vigência correta; indisponibilidade de um emissor não bloqueia os demais; códigos locais não são copiados indiscriminadamente; documentos e protocolos continuam exportáveis mesmo na troca de fornecedor.

## 9. Estrutura técnica necessária

A interface pode continuar na HostGator; GitHub continua guardando o código; Supabase pode continuar como base de autenticação e dados. Será necessária execução segura no servidor para integrações e tarefas agendadas. Funções do Supabase são uma opção a validar; requisitos de certificado, TLS, assinatura e conectividade do banco/emissor precisam de uma prova técnica antes de garantir que esse ambiente atende tudo.

Credenciais bancárias, certificados e segredos fiscais nunca devem ir para o navegador, dist ou repositório. Cada imobiliária deve ter seu vínculo de integração, permissões e trilha de auditoria. Proprietários, locatários e documentos financeiros exigem acesso restrito; não usar buckets públicos para esse conteúdo.

Adicionar entidades próprias para pessoas, contratos, regras de encargos, versões, exceções, competências, itens de cobrança, títulos bancários, eventos de pagamento, saldos/repasses, documentos fiscais e auditoria. Reservar valores de terceiros separadamente. Usar transações, proteção contra execução concorrente e fila de operações externas; “solicitação enviada” não pode ser sinônimo de “operação confirmada”.

## 10. Critérios para aceitar a entrega

1. IPTU programado para janeiro não aparece nas competências anteriores, inclusive após reprocessamento.
2. Excluir somente novembro não exclui janeiro; encerrar a recorrência impede todas as novas parcelas dentro do alcance escolhido.
3. Repetir a geração do mês não duplica a parcela nem registra outro boleto.
4. Timeout após emissão consulta o título antes de repetir a requisição.
5. Alteração de cobrança já registrada mostra estado pendente até confirmação do banco.
6. O beneficiário/convênio e a conta de liquidação conferem com o cadastro autorizado da imobiliária.
7. Pagamento por código de barras e por Pix associado ao título não gera dupla quitação ou duplo repasse; eventual pagamento duplicado segue fluxo de exceção.
8. Notificações repetidas ou fora de ordem, falha de notificação e consulta periódica produzem o mesmo saldo conciliado.
9. Pagamento parcial, juros, desconto, atraso e estorno preservam os valores e a destinação de cada item.
10. Não há recibo de quitação antes do pagamento nem confirmação de crédito ao proprietário antes do repasse.
11. Total recebido se reconcilia com valores de terceiros, receita própria, encargos, tarifas, ajustes e saldo pendente, sem diferenças escondidas.
12. NFS-e é vinculada ao serviço e tomador corretos; rejeição ou resposta perdida não cria duplicidade.
13. Operador autorizado corrige vigências e exceções sem chamado ao fornecedor, preservando histórico e limites de acesso.
14. Usuário de outra imobiliária não consulta contratos, documentos, credenciais ou saldos alheios.

## 11. Ordem de implementação

Etapa 1 — Contratos e cálculo: cadastro completo, vigências, encargos, exceções, prévia mensal e histórico. Critério de saída: cenários de IPTU e valores conciliados aprovados pelo cliente.

Etapa 2 — Operação manual assistida: demonstrativos, controle de pagamentos e repasses com comprovantes, vínculo de notas emitidas fora do sistema. Não apresentar baixa manual como confirmação automática bancária.

Etapa 3 — Sicredi: homologação, registro/alteração/baixa, consulta, notificações e conciliação. Piloto com poucos contratos e autorização para qualquer transação real.

Etapa 4 — NFS-e: canal fiscal validado, homologação, emissão/consulta/eventos, proteção contra duplicidade e tratamento de rejeições. A prova de acesso fiscal pode começar em paralelo às etapas anteriores.

Etapa 5 — Automação e escala: geração programada, alertas, monitoramento, fechamento e, se contratado, avaliação de repasses automatizados. Nenhuma transferência real está incluída nesta análise.

## 12. Informações que faltam antes de implementar

- Para cada imobiliária piloto: município/UF, regime tributário, inscrição municipal e portal atual de NFS-e; validação do contador e amostra anonimizada de nota correta. A abrangência nacional do produto já está confirmada.
- Titularidade e convênio da conta Sicredi; contratação da API; disponibilidade de boleto híbrido; condições e prazos de liquidação.
- Contrato e amostras anonimizadas do boleto, demonstrativo do locatário e prestação de contas do proprietário.
- Natureza/destino dos R$ 30, base da administração de R$ 50 e tratamento de IPTU, condomínio, seguros e tarifas.
- Regra de competência versus vencimento, cobrança proporcional, reajuste, inadimplência, cancelamento, pagamento parcial e prazo de repasse.
- Volume de contratos e se cada imobiliária receberá em conta própria.

Não enviar senhas, certificados privados ou chaves pelo chat. Nesta etapa bastam as informações operacionais e exemplos sem dados pessoais.

## Recomendação final

Priorizar o controle de locação e a autonomia para corrigir cobranças; depois integrar Sicredi e emissão fiscal. A promessa comercial correta é rastreabilidade, vigência respeitada e recebimento no convênio próprio validado — não prazo bancário garantido nem ausência total de dependências externas.
