import { OCCURRENCE_STATUS } from "@/lib/rental-occurrences";
import { portalProgress } from "@/lib/portal-progress";

export function PortalProgress({ status, dueDate }: { status: string; dueDate?: string | null }) {
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Fortaleza" }).format(
    new Date(),
  );
  const current = portalProgress(status, dueDate, today);
  return (
    <section aria-label="Andamento do atendimento" className="space-y-3 rounded-lg bg-muted/40 p-3">
      <p className="font-medium">
        {OCCURRENCE_STATUS[status as keyof typeof OCCURRENCE_STATUS] || "Situação não identificada"}
      </p>
      <ol className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
        {["Análise", "Preparação", "Execução", "Conclusão"].map((label, index) => (
          <li
            key={label}
            aria-current={current.stage === index ? "step" : undefined}
            className={
              current.stage === index
                ? "rounded-md border border-primary bg-primary/10 px-2 py-2 text-primary font-medium"
                : "rounded-md border px-2 py-2 text-muted-foreground"
            }
          >
            {label}
            {current.stage === index && <span className="sr-only">: etapa atual</span>}
          </li>
        ))}
      </ol>
      <p className="text-sm">{current.explanation}</p>
      {status !== "completed" && (
        <p
          className={
            current.overdue
              ? "text-sm font-medium text-destructive"
              : "text-sm text-muted-foreground"
          }
        >
          Próximo retorno:{" "}
          {dueDate ? dueDate.split("-").reverse().join("/") : "A combinar com a imobiliária"}
          {current.overdue && " · Retorno vencido; consulte a imobiliária"}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Etapa atual informada pela imobiliária. As demais etapas não comprovam ações já realizadas.
      </p>
    </section>
  );
}
