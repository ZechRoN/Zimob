# Contratos, importação e portais — 06/11/2026

## Entrega implementada

### Contratos

Locações → Abrir contrato → Reajustes, aditivos e renovação → Nova alteração.

- Reajuste por valor ou percentual informado e conferido, com arredondamento em centavos. Não consulta índice econômico automaticamente.
- Aditivo financeiro: aluguel, administração e vencimento por competência.
- Renovação: prorroga o término do mesmo contrato, preservando imóvel, participantes e documentos. Encargos continuam com suas próprias vigências; não são prorrogados silenciosamente.
- Conferência antes da confirmação; motivo, autor, data e termos anteriores registrados.
- Termos de origem preservados. Prévia, conferência de fechamento, lista de pendências e aluguel apresentado no portal usam os termos da competência correspondente.
- Meses anteriores à alteração mantêm o aluguel anterior. Fechamentos aprovados impedem mudança no período afetado até cancelamento explícito. Cancelar não apaga o snapshot anterior.
- Renovação de término parcial considera o próprio mês afetado na proteção dos fechamentos.
- Repetir um pedido não duplica revisão; conteúdo diferente com o mesmo identificador é rejeitado; revisão concorrente exige atualizar os dados.
- Ativação e renovação verificam sobreposição do período com outros contratos do imóvel. Contratos existentes não foram encerrados ou modificados automaticamente.

Aditivos desta entrega não trocam partes, imóvel nem regra de proporcionalidade. Para correções financeiras posteriores, registre outra revisão na mesma competência ou em competência posterior, respeitando os fechamentos; não há exclusão de revisões pela interface.

### Importação assistida

Locações → Importar cadastros, disponível para owner/admin/master.

- Pessoas, imóveis e contratos, nessa ordem, com CSV de até 100 registros e 2 MB por lote.
- Cabeçalho de modelo, associação de colunas, prévia, identificação de origem e relatório CSV.
- CSV aceita vírgula ou ponto e vírgula como separador, campos entre aspas e quebras de linha em campos.
- Prévia executa as mesmas validações do cadastro, revertendo as gravações transitórias. O lote e o relatório de conferência ficam registrados para auditoria.
- Confirmação explícita grava todos os registros válidos do lote ou nenhum deles. O banco verifica novamente os dados, incluindo cadastros criados depois da prévia.
- Mesma empresa/entidade/origem/código legado reconhece repetição. Alterar os dados de uma referência já importada gera rejeição, sem sobrescrever o cadastro.
- Imóveis são criados inativos; contratos, em rascunho. Participantes são localizados pelo CPF/CNPJ e os imóveis por código cadastrado, sempre dentro da mesma imobiliária.
- A prévia expira após 24 horas; repetir a confirmação de um lote concluído consulta o mesmo resultado.

Usar sempre a mesma identificação de origem. A operação não sincroniza edições posteriores feitas manualmente. Códigos automáticos podem ter intervalos, inclusive por prévias revertidas; não são numeração fiscal.

Saldos de abertura, títulos em circulação, encargos recorrentes, histórico financeiro, contas, anexos e liberações de portal não são carregados por esse CSV. A migração completa do sistema antigo e o piloto continuam pendentes de formato/amostra, implementação dos respectivos mapeamentos e reconciliação com o cliente. Não ativar cobranças paralelas para títulos já emitidos no legado.

### Portais

- Novo acesso `/locatario`, com criação/entrada de conta, recuperação e troca de senha.
- Pessoas → Acesso aos portais: confirmação de identidade e liberação explícita para proprietário ou locatário. Uma pessoa com ambos os papéis possui controles separados.
- **Demonstrativos e pagamentos exigem autorização financeira adicional**, desligada por padrão, inclusive para proprietários já vinculados. Alterar essa opção exige salvar novamente a liberação.
- Locatário consulta seus imóveis/contratos, solicita manutenção e acompanha somente atendimentos criados pela própria conta ou explicitamente compartilhados pela equipe.
- Conversas e anexos de locatário usam RPCs, tabelas e bucket privado separados. Conversas com proprietário e registros internos não são liberados ao locatário.
- Fotos JPEG/PNG/WebP e PDFs de até 10 MB: preparação, envio, confirmação, recuperação de pendência e arquivamento. Revogação bloqueia novas consultas/downloads; URLs assinadas ou cópias já obtidas mantêm os limites existentes.
- Em Ocorrências, a equipe dispõe de área própria para mensagens e arquivos do locatário. Primeiro envio compartilhado libera o título e andamento daquele atendimento, com orientação na tela.
- Proprietário e locatário autorizados consultam demonstrativos por competência, fechamentos cancelados identificados e pagamentos/estornos manuais. Transferências aparecem apenas para proprietário.
- Resposta financeira contém somente título, valor, débito e crédito de cada item; não envia justificativas internas nem IDs de documentos/ocorrências dos créditos de reparo.
- Download HTML imprimível em PDF. Nenhum documento gerado é apresentado como boleto bancário, NFS-e ou confirmação automática de pagamento.

## Banco e acesso

As três migrações abaixo foram aplicadas em transação no editor principal do projeto `kfobwttzodrmfuutuxhk`, após verificar os pré-requisitos e a ausência das novas estruturas:

1. `20261106132210_rental_contract_revisions.sql`
2. `20261106133059_assisted_registry_import.sql`
3. `20261106134339_tenant_portal_and_statements.sql`

Conferência real: seis tabelas novas, todas com RLS ativa e sem leitura anônima. Nenhuma importação, liberação de cliente, alteração de contrato real, emissão fiscal ou transferência foi realizada durante a implantação. As migrações não devem ser executadas novamente nesse projeto.

Authentication → URL Configuration recebeu os quatro caminhos específicos de produção: `/proprietario`, `/proprietario-senha`, `/locatario` e `/locatario-senha`. Domínio e URLs existentes foram preservados; não foram usados curingas. Confirmação na tela: dez URLs no total. O recebimento efetivo de emails precisa ser conferido com uma conta de teste após publicação.

## Validação

Testes de integração em PGlite cobrem revisão por competência, idempotência, conflito, bloqueio por fechamento, correção na mesma competência, prorrogação com término parcial, sobreposição e rollback; importação sem persistência na prévia, lote atômico, repetição, mudanças entre prévia e confirmação e isolamento; portal de locatário, liberação financeira adicional, conversa/anexos separados, revogação e exclusão de metadados privados.

Revisão independente identificou e levou à correção do rótulo do vencimento de origem e da projeção dos itens financeiros. Teste reproduziu a exposição de metadados antes da correção e passou depois. Uma regressão de filtros do portal durante integração foi detectada e corrigida preservando a versão atual da consulta.

Conferência visual dos componentes reais com dados fictícios: reajuste de 10% em R$ 1.100,00 produz R$ 1.210,00, mapeamento e confirmação de CSV, demonstrativo em celular 390×844, conversa/anexos e autorização financeira desmarcada. Não substitui homologação com usuários reais após upload.

Verificação final: **100 testes passaram, zero falhas**; tipos, lint, conferência do diff e build de produção passaram. O build conserva o aviso de tamanho do arquivo principal já existente. A extração do componente compartilhado do portal preserva o carregamento das rotas sob demanda.

## Partes do plano ainda abertas

- Conectores bancário e fiscal ainda precisam ser implementados e homologados. Não basta publicar este pacote ou preencher uma chave.
- Sicredi: contratação/habilitação, convênio, credenciais técnicas e ambiente de testes/produção por imobiliária. Consulta, baixa, conciliação, transferências, eventos e recuperação de falhas continuam pendentes.
- NFS-e: confirmar canal fiscal/provedor, município, emissor, serviço, regime, certificado/credenciais e validação contábil. Revalidar a documentação atual antes de implementar o plano de outubro, inclusive os endpoints de cadastro de empresa.
- Envio automático de email/WhatsApp e assinatura eletrônica: provedor, credenciais, preferências e implementação dos conectores/filas ainda pendentes.
- Piloto e importação integral do legado: amostra exportada, saldos, títulos, anexos, data de corte, regras de repasse e aceite do cliente.
- Homologação de um ciclo mensal real e das novas telas publicadas continua necessária.

Portanto, esta entrega fecha novas lacunas internas, **não encerra todas as fases 0–9**. O controle de pagamentos permanece manual.

Fontes de implantação consultadas em 06/11/2026: [acesso à API Sicredi](https://developers.sicredi.com.br/public/docs/como-obter-acesso-%C3%A0-api-de-cobran%C3%A7a), [cadastro de empresas NFE.io](https://nfe.io/docs/desenvolvedores/rest-api/nota-fiscal-de-servico-v1/companies/) e [gerenciamento atual de contribuintes](https://nfe.io/docs/documentacao/gerenciamento-empresas/visao-geral/).

## Publicação

Pacote cumulativo: `release.local/zimob-contratos-importacao-portais-20261106.zip`. O usuário faz o upload/extração no cPanel, incluindo `.htaccess`. O banco já foi atualizado; não é necessário reenviar SQL. Após publicar, conferir `/locatario`, recuperação de senha, revisões em contrato de teste e liberação financeira explícita antes de disponibilizar demonstrativos a clientes.
