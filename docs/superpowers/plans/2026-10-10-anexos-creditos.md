# Anexos privados e crédito de reparo

Continuação autorizada do plano de manutenção. Execução nesta conversa.

- [x] Testar documentos por ocorrência e crédito com isolamento, duplicidade e fechamento.
- [x] Migração 010: ampliar documentos privados; crédito imutável, criação e cancelamento.
- [x] Integrar crédito na prévia, conferência e fechamento existentes.
- [x] Tela de anexos e registro/consulta/cancelamento do crédito dentro da ocorrência.
- [x] Revisar, testar, compilar e preparar instalação com migrações 009 e 010.

Usar rental_document existente com terceiro vínculo exclusivo occurrence_id e mesmo
bucket privado. Fotos/PDF até 10 MB; metadados e arquivos sem sobrescrita, pendências
recuperáveis. Vídeo permanece etapa futura.

Crédito: inquilino declara ter pago, custo aprovado assumido por proprietário ou
imobiliária, ocorrência concluída, comprovante pronto da mesma ocorrência, valor
positivo até o orçamento aprovado e competência dentro da locação. Um crédito vigente
por ocorrência; lançamento repetido idêntico retorna o existente. Parcelamento não
entra nesta entrega. Saldo negativo é crédito a conferir, sem transferência automática.

Criar/cancelar trava contrato antes de ocorrência/crédito, serializando com fechamento.
Competência fechada bloqueia novo lançamento e cancelamento. Crédito guarda fotografia
da aprovação e do documento; alterações futuras da ocorrência não modificam o crédito.
Cancelamento exige motivo e preserva registro. Cancelar fechamento permite rever crédito.
Administração continua sobre aluguel calculado, antes do crédito de reparo.

Mesmos papéis de Locações, sem permissões externas ampliadas. SQL e frontend entregues
separadamente. Conferir banco antes de aplicar 009: entrega anterior ainda não instalada.
