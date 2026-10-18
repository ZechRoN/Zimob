# Portal: preparar atualizações de serviço

Entrega de 11/10/2026. Na conversa com o proprietário, a equipe pode abrir **Preparar atualização do serviço**, escolher visita combinada, andamento ou conclusão informada e preencher os detalhes.

Uma visita exige data válida, horário de Fortaleza e nome do prestador. Os demais relatos permitem data, horário e prestador opcionais; informar horário exige data. Os detalhes são obrigatórios. O texto gerado preserva a data escolhida sem conversão de fuso e respeita o limite da conversa.

**Preparar mensagem para revisão** somente preenche o rascunho da mensagem compartilhada. A equipe confere e pode editar o texto antes de clicar em **Enviar ao portal do proprietário**. O formulário não sobrescreve um rascunho não vazio. Os dados preparados não ficam salvos até o envio pelo fluxo existente.

O proprietário consulta o relato na conversa e pode responder normalmente. A mensagem de conclusão é um relato da imobiliária, não confirmação do proprietário. O envio não altera a situação da ocorrência, registra visita em calendário, aceita orçamento ou cria lançamento financeiro. A equipe mantém a situação pelo controle existente da ocorrência e compartilha fotos/PDFs na área de arquivos.

Não há nova migração nem envio automático de e-mail ou WhatsApp. Nenhuma mensagem de cliente foi enviada durante o desenvolvimento. Os testes cobrem visita completa, datas inválidas/ano bissexto, horários, limite de texto e relatos opcionais. A revisão de código não encontrou problemas materiais.

Pacote cumulativo: `release.local/zimob-portal-relatos-20261011.zip`. O usuário faz o upload no cPanel. A conferência visual da versão publicada fica pendente da publicação.

Continuam pendentes agenda própria de visitas, confirmação de execução pelo proprietário e integração conferida com o financeiro.
