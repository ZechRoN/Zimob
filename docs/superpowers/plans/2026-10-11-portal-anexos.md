# Fotos e comprovantes compartilhados no portal

Continuação do portal autorizado: anexar fotos do problema e comprovantes à conversa com a imobiliária. Não compartilhar documentos internos existentes.

1. Testar preparo por proprietário liberado, bloqueio de outra conta, restrições de tipo/tamanho, recebimento antes da confirmação, visibilidade apenas após confirmação e revogação.
2. Criar migração 022: registro próprio de anexos, bucket privado e funções para preparar, confirmar, listar e arquivar. Caminho definido pelo servidor, sem substituição de arquivo existente. Autorização na tabela e no armazenamento.
3. Conferir tamanho e tipo declarados com os metadados do objeto recebido. Permitir reenvio seguro do mesmo registro pendente e confirmação após falha de conexão.
4. Adicionar componente de anexos na conversa compartilhada, com consentimento explícito de compartilhamento, arquivos limitados a JPEG/PNG/WebP/PDF e 10 MB. Download autenticado, sem URL pública ou link assinado.
5. Conferir testes de isolamento e exclusão autorizada da imobiliária, tipos, lint e build. Preparar pacote cumulativo e SQL para migrações pendentes; usuário realiza upload no cPanel.

Limites: não incluir vídeo, WhatsApp/email, aprovação de orçamento, crédito no aluguel, pré-visualização pública ou publicação retroativa de arquivos internos. Arquivar bloqueia novas consultas e downloads, mas não apaga cópias já recebidas. Arquivos arquivados permanecem armazenados.
