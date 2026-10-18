const progress: Record<string, { stage: number; explanation: string }> = {
  open: { stage: 0, explanation: "A solicitação foi registrada e aguarda análise da imobiliária." },
  analysis: {
    stage: 0,
    explanation: "A imobiliária está analisando o problema e o atendimento necessário.",
  },
  waiting_owner: {
    stage: 1,
    explanation:
      "O atendimento aguarda um retorno do proprietário. Confira a conversa para saber o que precisa ser informado.",
  },
  waiting_quote: {
    stage: 1,
    explanation:
      "O atendimento aguarda orçamento. Consulte as propostas compartilhadas na conversa.",
  },
  approved: {
    stage: 1,
    explanation:
      "A imobiliária registrou a aprovação interna do orçamento. O agendamento e a execução ainda precisam ser acompanhados.",
  },
  scheduled: {
    stage: 1,
    explanation:
      "O atendimento está agendado. Confira na conversa a data e as orientações combinadas; a data de retorno abaixo não é a data da visita.",
  },
  working: {
    stage: 2,
    explanation:
      "A imobiliária informou que o serviço está em execução. Consulte a conversa para acompanhar os detalhes.",
  },
  completed: {
    stage: 3,
    explanation:
      "A imobiliária marcou o atendimento como concluído. Confira os relatos e comprovantes compartilhados na conversa.",
  },
};
export function portalProgress(status: string, dueDate: string | null | undefined, today: string) {
  const info = progress[status];
  return {
    stage: info?.stage ?? null,
    explanation: info?.explanation ?? "Confira a situação deste atendimento com a imobiliária.",
    overdue: status !== "completed" && !!dueDate && dueDate < today,
  };
}
