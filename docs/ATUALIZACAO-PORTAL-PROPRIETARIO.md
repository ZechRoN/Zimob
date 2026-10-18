# Portal do Proprietário — primeira entrega

Registro da primeira versão. Solicitações, conversa e anexos foram acrescentados depois; consultar [entrega atual dos anexos](ATUALIZACAO-PORTAL-ANEXOS.md) para o pacote cumulativo e o estado atual do banco.

Implementado em 11/10/2026. A migração 020 foi instalada e conferida no Supabase real. Nenhuma conta foi liberada automaticamente. A publicação da interface depende do upload do pacote pelo operador.

## O que o proprietário consegue consultar

O endereço `/proprietario` possui entrada própria, criação de conta, confirmação de email e recuperação de senha. Após a liberação pela imobiliária, apresenta três abas paginadas:

- **Meus imóveis:** título, código, cidade, bairro e situação operacional do imóvel.
- **Meus contratos:** código, imóvel, situação, datas e valor contratual do aluguel. O valor exibido não representa recebimento ou repasse.
- **Ocorrências:** título, contrato, categoria, situação, prioridade e data de retorno, para acompanhar o andamento da manutenção.

Esta versão é de consulta. Não permite abrir solicitações, responder mensagens, anexar arquivos, aprovar orçamentos ou consultar extratos financeiros. Descrições e comentários internos, identidade do inquilino, responsáveis internos, custos, documentos e contas bancárias não são enviados ao portal.

## Como liberar um proprietário

1. Em **Pessoas**, mantenha o proprietário ativo, com papel de proprietário ou locador e email correto.
2. Confira os vínculos: o proprietário do imóvel no cadastro interno e o locador nos contratos. Contratos em rascunho não aparecem; ativos e encerrados podem aparecer para seu locador.
3. Oriente a pessoa a criar uma conta em `https://zimob.zivello.com.br/proprietario`, com esse mesmo email, e confirmar o email recebido.
4. Um usuário da imobiliária com perfil owner, admin ou super abre **Pessoas → Portal do proprietário**. Confere identidade e email, marca a confirmação e seleciona **Liberar acesso**. O perfil financeiro não administra essa liberação.
5. Para retirar o acesso, use **Revogar acesso** nessa mesma tela.

Não existe convite automático. Uma conta não recebe acesso apenas por cadastrar um email. O vínculo é explícito e registrado na auditoria. Uma pessoa pode estar ligada a uma única conta por vez; uma nova liberação substitui a conta anterior. Uma conta pode reunir vários vínculos explicitamente liberados.

O imóvel aparece pelo proprietário atual de seu cadastro interno ou por contrato ativo/encerrado no qual a pessoa liberada é locador. Alterar esses vínculos muda o escopo consultado. Arquivar a pessoa bloqueia seu acesso; desarquivar pode restaurá-lo se a liberação continuar habilitada. Empresas bloqueadas, canceladas ou com teste vencido não liberam consultas.

A revogação bloqueia novas consultas no servidor. Informações já carregadas na tela podem permanecer visíveis até a atualização; não existe apagamento remoto de conteúdo já recebido.

## Publicação e piloto

Subir e extrair `release.local/zimob-portal-proprietario-20261011.zip` na raiz do site, preservando o `.htaccess` incluído. A migração 020 já foi aplicada; não é necessário executá-la novamente.

Antes de liberar clientes no piloto, conferir a lista de redirecionamentos permitidos do Supabase Auth para os endereços `/proprietario` e `/proprietario-senha` no domínio publicado. Confirmar recebimento de email de confirmação e recuperação com uma conta de teste controlada pelo operador. A entrega real desses emails não foi validada nesta etapa.

O fluxo antigo de recuperação dos colaboradores mantém os endereços originais.

## Validação

- Suíte completa: 74 testes passaram.
- Teste específico do portal passou novamente após as últimas alterações, incluindo conta sem email confirmado, ausência de acesso inicial, vínculo explícito, isolamento entre empresas, proteção das tabelas internas, exclusão de rascunhos, campos limitados, paginação, revogação e arquivamento.
- Verificação de tipos e lint passaram.
- Build de produção concluído. ZIP conferido com `index.html` e `.htaccess`, sem configuração do servidor de teste local.
- A conferência visual local ficou bloqueada por timeout de conexão do navegador; não foi considerada aprovada. Conferir as três abas após publicar, usando uma conta de teste liberada pelo operador.
- Banco real: função instalada, proteção da tabela de vínculos habilitada, acesso anônimo bloqueado e zero contas liberadas na verificação.

## Próximas entregas

1. Solicitações e conversas do proprietário com mensagens explicitamente compartilhadas, separadas das anotações internas.
2. Fotos e comprovantes com permissão por destinatário e trilha de acesso.
3. Orçamentos e aprovação de manutenção, com decisão e histórico registrados.
4. Demonstrativos e repasses do proprietário, após concluir as regras de pagamentos, descontos, estornos e conciliação.

Essas próximas entregas ainda não fazem parte deste pacote.
