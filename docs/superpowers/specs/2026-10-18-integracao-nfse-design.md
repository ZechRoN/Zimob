# Integração de NFS-e por imobiliária

## Objetivo

Permitir que cada imobiliária do Zimob prepare, emita, acompanhe e arquive suas próprias NFS-e de serviços a partir de receitas registradas no Financeiro. A emissão será intermediada inicialmente pela NFE.io, mantendo a chave da API fora do navegador e vinculando cada documento à imobiliária emissora.

O módulo atende taxas de administração, comissões e outras receitas de serviços da imobiliária. Ele não emite notas em nome de proprietários nem transforma automaticamente todo pagamento de aluguel em nota fiscal.

## Limites da primeira entrega

A primeira entrega deixa o Zimob pronto para a integração e permite operar em homologação quando uma imobiliária possuir conta na NFE.io. A ativação em produção depende de validação fiscal da imobiliária, credenciais válidas e conferência contábil dos códigos de serviço e tributos.

Ficam fora desta etapa: emissão em nome de proprietários, suporte direto a prefeituras fora da cobertura do provedor, cálculo tributário automático, substituição de notas e envio automático por e-mail.

## Arquitetura

### Domínio e segurança

Cada imobiliária terá uma configuração fiscal própria. O navegador poderá consultar apenas o estado da integração e dados públicos da empresa. Chaves da NFE.io, certificados e outros segredos não serão gravados em tabelas legíveis pelo cliente nem incluídos no build do Vite.

Um conector fiscal executado no ambiente de servidor será o único responsável por chamar a NFE.io. Ele receberá uma solicitação autenticada do Zimob, validará a permissão da imobiliária, enviará a nota e persistirá a resposta. O desenho permite trocar a NFE.io por outro provedor no futuro sem alterar as telas ou o modelo principal de notas.

### Registros principais

`fiscal_company_settings` representa a habilitação fiscal por imobiliária: dados do emissor, cidade, códigos de serviço, regime e estado da integração. Segredos ficam em cofre/configuração do servidor e são referenciados por identificador, nunca expostos.

`service_invoice` é o registro imutável da intenção e do resultado fiscal. Guardará a imobiliária, a receita de origem, tomador, competência, descrição, valores, tributos informados, identificador externo, número da NFS-e, chave de acesso, status, mensagens de erro e autorias.

`service_invoice_attempt` registra cada tentativa de envio, consulta ou cancelamento, com data, operação, resultado e referência externa. É a trilha de auditoria e evita que o sistema trate repetição de tela como nova emissão.

Os artefatos retornados pelo provedor (XML e PDF/DANFSe) serão guardados em armazenamento privado e associados à nota. O banco mantém apenas seus metadados e caminhos protegidos.

### Estados

Uma nota começa em `rascunho`. Após confirmação passa a `na_fila`; enquanto o provedor processa fica `processando`. Uma resposta autorizada resulta em `autorizada`; falha fiscal resulta em `rejeitada`; cancelamento confirmado resulta em `cancelada`.

`rejeitada` nunca é interpretada como nota emitida. `autorizada` só será exibida quando houver confirmação do provedor. Uma operação que expira ou falha tecnicamente preserva o identificador de idempotência e pode ser consultada novamente sem criar uma segunda NFS-e.

## Experiência no Zimob

### Configurações

Administradores terão uma seção “Fiscal e NFS-e” em Configurações. Ela exibe o estado da conexão e coleta os campos que não são segredos: razão social, CNPJ, inscrição municipal, município, regime, código municipal/federal do serviço e descrição padrão.

A chave da NFE.io será configurada exclusivamente pelo fluxo seguro do servidor. Até ela estar presente, o sistema permite salvar o perfil fiscal, mas mostra que a emissão está indisponível.

### Financeiro

As receitas passam a oferecer a ação “Preparar NFS-e” para usuários com perfil proprietário, administrador ou financeiro. O formulário começa com os dados da receita e pede ou confirma os dados do tomador, descrição do serviço, competência, código do serviço e valores.

A prévia não envia nada ao fisco. Somente o botão “Emitir NFS-e” cria a solicitação fiscal. A tela informa que valores, emitente, tomador e descrição não podem ser alterados depois da autorização; correções serão tratadas por cancelamento ou substituição em uma etapa futura.

Cada receita poderá ter no máximo uma NFS-e ativa. A emissão de outra nota para a mesma receita exige que a anterior tenha sido rejeitada ou cancelada, com trilha completa de auditoria.

### Histórico

O Financeiro terá uma aba “Notas fiscais” com filtros por competência, situação e emitente. Cada item mostra a receita de origem, tomador, valor, situação, número da NFS-e e data. A página de detalhe apresenta erros, tentativas, XML e PDF/DANFSe quando disponíveis, além da ação de solicitar cancelamento para notas autorizadas.

## Integração com a NFE.io

O adaptador representa operações de criar empresa, criar NFS-e, consultar situação, cancelar e obter XML/PDF. O payload é montado somente a partir do instantâneo salvo em `service_invoice`, para que uma alteração posterior no cadastro da pessoa ou da receita não mude uma nota já enviada.

O conector usa uma chave de idempotência derivada do identificador interno da nota. Em respostas assíncronas, o adaptador grava o identificador externo e retorna `processando`; uma rotina segura consulta o provedor até receber estado terminal. Webhooks podem complementar a rotina em uma fase posterior, mas não são requisito para a primeira entrega.

## Permissões

Somente `owner`, `admin` e `financeiro` podem ver ou operar notas da sua imobiliária. Somente `owner` e `admin` podem alterar a configuração fiscal. As regras de linha do Supabase devem impedir que usuários leiam registros ou artefatos de outra imobiliária.

## Erros e auditoria

Erros de validação são exibidos antes da emissão. Rejeições do provedor preservam o motivo técnico e uma mensagem legível. Falhas de rede não marcam a nota como rejeitada: deixam-na em processamento ou com tentativa pendente para consulta posterior.

O sistema registra quem preparou, solicitou emissão, solicitou cancelamento e executou cada ação. Nunca registra chaves ou certificado em mensagens de erro, logs de interface ou tabelas públicas.

## Validação

Serão criados testes de domínio para estados permitidos, bloqueio de duplicidade e montagem do instantâneo fiscal. Testes de banco cobrirão isolamento por imobiliária e permissões. O adaptador será testado com respostas simuladas de emissão imediata, emissão assíncrona, rejeição e cancelamento.

Antes de produção, uma imobiliária piloto deverá emitir em homologação usando seus próprios dados fiscais. A liberação de produção será bloqueada até que a imobiliária confirme os dados com sua contabilidade.
