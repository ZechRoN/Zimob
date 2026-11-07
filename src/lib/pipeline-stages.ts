export const PIPELINE_STAGES = [
  { id: "lead_novo",         label: "Novo lead",        color: "#6B7280", bg: "#F3F4F6" },
  { id: "contato_iniciado",  label: "Contato iniciado", color: "#1E40AF", bg: "#DBEAFE" },
  { id: "qualificado",       label: "Qualificado",      color: "#C2410C", bg: "#FFEDD5" },
  { id: "visita_marcada",    label: "Visita marcada",   color: "#A16207", bg: "#FEF3C7" },
  { id: "visita_realizada",  label: "Visita realizada", color: "#854D0E", bg: "#FEF9C3" },
  { id: "proposta_enviada",  label: "Proposta enviada", color: "#15803D", bg: "#DCFCE7" },
  { id: "negociacao",        label: "Negociação",       color: "#1D4ED8", bg: "#DBEAFE" },
  { id: "contrato",          label: "Contrato",         color: "#7C3AED", bg: "#EDE9FE" },
  { id: "fechado",           label: "Finalizado",          color: "#166534", bg: "#BBF7D0" },
  { id: "perdido",           label: "Perdido",          color: "#991B1B", bg: "#FEE2E2" },
] as const;

export const DB_TO_STAGE: Record<string, string> = {
  novo: 'lead_novo', em_atendimento: 'contato_iniciado', qualificado: 'qualificado',
  visita_marcada: 'visita_marcada', visita_realizada: 'visita_realizada',
  proposta: 'proposta_enviada', negociacao: 'negociacao', contrato: 'contrato',
  fechado: 'fechado', perdido: 'perdido',
};
export const STAGE_TO_DB: Record<string, string> = Object.fromEntries(
  Object.entries(DB_TO_STAGE).map(([status, stage]) => [stage, status]),
);
export const LEAD_STATUS_META = Object.fromEntries(
  PIPELINE_STAGES.map(stage => [STAGE_TO_DB[stage.id], stage]),
);
