# Portal do Proprietário — fotos e comprovantes

Pacote mais recente e cumulativo: [central de avisos do portal](ATUALIZACAO-PORTAL-AVISOS.md). Ele inclui os anexos descritos aqui.

Entrega de 11/10/2026. As migrações 021 (solicitações/conversa) e 022 (anexos) foram instaladas no Supabase real e verificadas. O bloqueio anterior do editor foi resolvido. Não é necessário executar os arquivos SQL novamente.

## Onde usar

No portal, abrir **Ocorrências → Abrir conversa → Fotos e comprovantes compartilhados**. Na imobiliária, abrir a ocorrência do contrato e usar a mesma área dentro de **Conversa com o proprietário**.

Informar título, selecionar uma foto JPEG/PNG/WebP ou PDF de até 10 MB e marcar a confirmação de compartilhamento. O arquivo só aparece para a outra parte depois de recebido e confirmado pelo sistema. Documentos internos já cadastrados não são copiados nem publicados automaticamente.

A lista mostra título, nome do arquivo, tamanho, origem e data. Permite baixar arquivos recebidos, consultar páginas de dez registros, atualizar, arquivar e restaurar. Quem enviou e a equipe autorizada podem arquivar/restaurar; a confirmação de recebimento é exclusiva de quem iniciou o upload.

## Falha de conexão

Um envio preparado fica pendente e aparece apenas para quem o iniciou. **Confirmar recebimento** confere se o arquivo já chegou. Se ainda não chegou, **Reenviar** permite selecionar o mesmo arquivo (nome, tipo e tamanho) para continuar aquele registro. O identificador permanece o mesmo, sem substituir um arquivo recebido.

Alterar arquivo ou título no formulário de novo envio inicia outro registro. Antes de repetir, conferir se existe pendência ou arquivo já recebido. Após arquivar um pendente, ele também pode ser restaurado na lista de arquivados.

## Proteção

- Bucket `rental-portal-files` privado, separado dos documentos internos.
- Consulta, preparo e alteração verificam a conta atual e o contrato liberado. Não há liberação automática por email.
- O armazenamento verifica acesso novamente em cada operação; revogar acesso, arquivar a pessoa ou suspender a empresa bloqueia novos downloads.
- Download autenticado, sem URL pública ou link assinado compartilhável. Arquivo pendente só pode ser recebido ou consultado por quem iniciou o upload.
- O servidor confere tamanho e tipo declarados com os metadados do arquivo recebido antes de compartilhá-lo. Isso não é análise antivírus nem validação integral do conteúdo.
- Não há substituição ou exclusão do arquivo por clientes. Arquivar retira o acesso ativo e mantém o binário armazenado. Restaurar volta a compartilhá-lo; cópias já baixadas não podem ser removidas remotamente.
- A exclusão autorizada de imobiliária limpa os registros de anexos. A remoção física de objetos órfãos no Storage não é feita por esta migração e exige uma etapa própria de limpeza do armazenamento.

Os perfis owner, admin, financeiro e super com acesso à ocorrência consultam os anexos recebidos. Proprietários precisam estar explicitamente liberados para o locador do contrato. Corretores não recebem esse acesso. Solicitações ou comprovantes não geram aprovação de orçamento, responsabilidade pelo custo ou desconto no aluguel.

## Publicação

Subir e extrair `release.local/zimob-portal-anexos-20261011.zip` na raiz do site pelo cPanel, incluindo `.htaccess`. O pacote é cumulativo: inclui o portal, solicitações, conversas e anexos. As migrações 021 e 022 já foram aplicadas; os SQLs em `release.local` são referências, não passos pendentes.

Após o upload, conferir com uma conta de teste controlada pelo operador: liberar acesso, abrir solicitação, enviar uma foto de teste sem dados pessoais, consultar pela equipe, responder, baixar, arquivar/restaurar e revogar o acesso. Não usar clientes reais para o piloto.

## Validação

Suíte completa: 75 testes passaram. A cobertura dos atendimentos agora inclui anexos: conta sem permissão, tipos e tamanho proibidos, confirmação antes do recebimento, divergência de metadados, reenvio, proteção contra substituição, arquivamento/restauração e revogação.

Tipos e lint passaram. Build final de produção concluído; pacote com `index.html` e `.htaccess`, usando o Supabase real e sem configuração do servidor de dados fictícios.

Banco real: funções de solicitação, conversa e anexos presentes; bucket privado; proteção da tabela habilitada; execução anônima bloqueada; zero anexos cadastrados na conferência. Nenhum arquivo ou mensagem de cliente foi enviado durante a implantação.

Conferência visual de ponta a ponta permanece pendente até o piloto após publicação. O navegador apresentou timeout ao acessar o ambiente local.

## Próximas etapas

Orçamentos para decisão explícita do proprietário, avisos de novas mensagens, vídeos e demonstrativos financeiros continuam fora desta entrega. O crédito por reparo permanece no processo interno da imobiliária, sem aprovação automática pelo portal.
