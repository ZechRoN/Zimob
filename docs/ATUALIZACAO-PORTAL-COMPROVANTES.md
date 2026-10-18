# Portal: comprovantes dos orçamentos

Entrega de 11/10/2026. A migração 025 foi instalada no Supabase real. A publicação da interface depende do upload pelo usuário no cPanel.

## Como usar

Na conversa da ocorrência, envie a foto ou PDF na área de arquivos e aguarde a confirmação do recebimento. No orçamento, abra **Ver comprovantes**, selecione o arquivo e confirme o vínculo. Cada proposta aceita até dez arquivos. Documentos internos não são publicados automaticamente.

O proprietário consulta e baixa os comprovantes junto da proposta antes de aceitar ou recusar. Se a equipe mudar os vínculos durante essa conferência, o sistema exige atualizar os arquivos e confirmar novamente a decisão.

Enquanto a proposta estiver pendente, a equipe pode retirar vínculos. Novos vínculos exigem contrato ativo, ocorrência aberta, proposta válida e proprietário correspondente. Retirar o vínculo não arquiva o arquivo da conversa. Um arquivo pertence a uma única versão de proposta; para usá-lo em outra proposta, envie outra cópia.

Após aceitar, recusar ou retirar a proposta, os vínculos ficam preservados. Arquivos ainda vinculados não podem ser arquivados. Enquanto pendente, é necessário retirar o vínculo antes de arquivar o arquivo na área geral.

## Proteções e limites

O acesso exige conta autenticada e autorização para o contrato. Os comprovantes respeitam o proprietário da proposta, inclusive no download e após alterações administrativas do proprietário. O histórico do vínculo permanece mesmo quando ele é retirado.

As mudanças geram aviso genérico na conversa, sem copiar dados do orçamento ou nomes dos arquivos. Não há envio automático de e-mail ou WhatsApp, lançamento financeiro, pagamento ou desconto no aluguel nesta etapa. Nenhum arquivo ou proposta de cliente foi criado durante a instalação.

Interfaces anteriores continuam funcionando em propostas que nunca tiveram comprovantes vinculados. Para decidir propostas com esse histórico, é necessário publicar a interface atualizada.

## Validação e publicação

Os 77 testes passaram, incluindo recebimento de arquivo, vínculo e repetição, isolamento, bloqueio de arquivamento, preservação após decisão e rejeição de confirmação com arquivos desatualizados. Verificação de tipos, análise de código e build passaram. A revisão não encontrou problemas materiais.

Conferência no banco: função instalada, proteção de registros habilitada, acesso anônimo bloqueado e chamadas antigas de apoio inacessíveis diretamente. Evidência: `tmp/portal-comprovantes-banco-20261011.png`.

Pacote cumulativo: `release.local/zimob-portal-comprovantes-20261011.zip`. Inclui as entregas anteriores do portal. A conferência visual da versão publicada fica pendente do upload no cPanel.

As próximas etapas ainda incluem comparação de alternativas, acompanhamento da execução e integração conferida com o financeiro.
