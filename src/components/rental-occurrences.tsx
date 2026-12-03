import { PortalConversation } from "@/components/portal-conversation";
import { TenantConversation } from "@/components/tenant-conversation";
import { useEffect, useState } from "react";
import { agendaDate, occurrenceReturnLabel } from "@/lib/occurrence-agenda";
import { PrivateDocuments } from "@/components/private-documents";
import { RentalRepairCredits } from "@/components/rental-repair-credits";
import { OccurrenceChecklist } from "@/components/occurrence-checklist";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type { RentalContract } from "@/lib/rentals";
import { rentalMoney } from "@/lib/rentals";
import { registryError } from "@/lib/people-property";
import {
  OCCURRENCE_STATUS as STATUS,
  OCCURRENCE_CATEGORY as CATEGORY,
  OCCURRENCE_PRIORITY as PRIORITY,
  OCCURRENCE_PARTY as PARTY,
  OCCURRENCE_AUDIENCE as AUDIENCE,
  occurrenceOverdue,
  type RentalOccurrence,
} from "@/lib/rental-occurrences";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const selectStyle = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm";
function Choices({
  name,
  label,
  options,
  value,
  optional = false,
}: {
  name: string;
  label: string;
  options: Record<string, string>;
  value?: string | null;
  optional?: boolean;
}) {
  return (
    <div>
      <Label htmlFor={"occ-" + name}>{label}</Label>
      <select
        id={"occ-" + name}
        name={name}
        defaultValue={value || ""}
        required={!optional}
        className={selectStyle}
      >
        <option value="">Selecione</option>
        {Object.entries(options).map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </div>
  );
}
function OccurrenceForm({
  row,
  pending,
  onSave,
}: {
  row?: RentalOccurrence;
  pending: boolean;
  onSave: (values: Json) => void;
}) {
  const Fields = row ? "details" : "div";
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const submitter = (e.nativeEvent as SubmitEvent).submitter;
        const closing = submitter?.getAttribute("value") === "complete";
        const fd = new FormData(e.currentTarget);
        const values: Record<string, Json> = {};
        for (const key of [
          "title",
          "description",
          "category",
          "priority",
          "requester",
          "responsible",
          "executor",
          "note",
        ])
          values[key] = String(fd.get(key) || "").trim();
        values.audience = "internal";
        values.due_date = String(fd.get("due_date") || "") || null;
        values.cost_party = String(fd.get("cost_party") || "") || null;
        values.estimated_cost =
          fd.get("estimated_cost") === "" ? null : Number(fd.get("estimated_cost"));
        if (row) {
          values.id = row.id;
          values.expected = row.updated_at;
          values.status = closing ? "completed" : String(fd.get("status"));
          if (closing) {
            onSave({ id: row.id, expected: row.updated_at, status: "completed", note: values.note || "Ocorrência encerrada" });
            return;
          }
        }
        onSave(values);
      }}
    >
      <fieldset disabled={pending} className="space-y-4">
        {row && (
          <div>
            <Label htmlFor="occ-note">Anotação do atendimento</Label>
            <Textarea id="occ-note" name="note" rows={5} maxLength={5000} />
          </div>
        )}
        <Fields className="space-y-4">
          {row && <summary className="cursor-pointer text-sm font-medium">Editar dados do atendimento</summary>}
          <div>
          <Label htmlFor="occ-title">Título</Label>
          <Input
            id="occ-title"
            name="title"
            required
            minLength={3}
            maxLength={200}
            defaultValue={row?.title}
            placeholder="Ex.: torneira vazando na cozinha"
          />
        </div>
        <div>
          <Label htmlFor="occ-description">Descrição do problema</Label>
          <Textarea
            id="occ-description"
            name="description"
            required
            minLength={3}
            maxLength={5000}
            defaultValue={row?.description}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Choices
            name="category"
            label="Tipo do problema"
            options={CATEGORY}
            value={row?.category}
          />
          <Choices
            name="priority"
            label="Urgência"
            options={PRIORITY}
            value={row?.priority || "normal"}
          />
          <Choices name="requester" label="Quem solicitou" options={PARTY} value={row?.requester} />
          {row && (
            <Choices
              name="status"
              label="Situação do atendimento"
              options={STATUS}
              value={row.status}
            />
          )}
          <div>
            <Label htmlFor="occ-responsible">Responsável pelo atendimento</Label>
            <Input
              id="occ-responsible"
              name="responsible"
              required
              minLength={2}
              maxLength={200}
              defaultValue={row?.responsible}
            />
          </div>
          <div>
            <Label htmlFor="occ-due_date">Próximo retorno</Label>
            <Input
              id="occ-due_date"
              name="due_date"
              type="date"
              defaultValue={row?.due_date || ""}
            />
          </div>
        </div>
        <details className="space-y-3 rounded-lg border p-3">
          <summary className="cursor-pointer font-medium">Dados de manutenção (opcional)</summary>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="occ-executor">Prestador / quem fará o reparo</Label>
              <Input
                id="occ-executor"
                name="executor"
                maxLength={200}
                defaultValue={row?.executor || ""}
              />
            </div>
            <div>
              <Label htmlFor="occ-estimated_cost">Orçamento (R$)</Label>
              <Input
                id="occ-estimated_cost"
                name="estimated_cost"
                type="number"
                min="0"
                max="999999999999.99"
                step="0.01"
                defaultValue={row?.estimated_cost ?? ""}
              />
            </div>
            <Choices
              name="cost_party"
              label="Quem assume o custo"
              options={PARTY}
              value={row?.cost_party}
              optional
            />
          </div>
          {row && (
            <p className="text-sm text-muted-foreground">
              Aprovar exige orçamento, responsável pelo custo e comentário. Alterar orçamento ou
              responsável pelo custo invalida a aprovação. Agendamento e execução exigem aprovação.
            </p>
          )}
        </details>
        </Fields>
        {!row && <div>
          <Label htmlFor="occ-note">
            {row ? "Justificativa / atualização" : "Observação inicial"}
          </Label>
          <Textarea
            id="occ-note"
            name="note"
            maxLength={5000}
            placeholder={row ? "Explique a mudança, autorização, conclusão ou reabertura" : ""}
          />
        </div>}
        <p className="text-xs text-muted-foreground">
          Esta observação fica com a equipe. Para falar com o proprietário ou o locatário, abra as
          mensagens do atendimento após salvar.
        </p>
        <Button type="submit">
          {pending ? "Salvando…" : row ? "Salvar atualização" : "Abrir ocorrência"}
        </Button>
        {row && row.status !== "completed" && (
          <div className="border-t pt-4">
            <Button type="submit" variant="outline" value="complete" formNoValidate>Encerrar ocorrência</Button>
          </div>
        )}
      </fieldset>
    </form>
  );
}

export function RentalOccurrences({ contract, initialOccurrence = null }: { contract: RentalContract; initialOccurrence?: RentalOccurrence | null }) {
  const qc = useQueryClient();
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState("");
  const [form, setForm] = useState<{ row?: RentalOccurrence } | null>(null);
  const [view, setView] = useState<RentalOccurrence | null>(initialOccurrence);
  const [documentsBusy, setDocumentsBusy] = useState(false);
  const [creditBusy, setCreditBusy] = useState(false);
  const [checklistBusy, setChecklistBusy] = useState(false);
  const [portalBusy, setPortalBusy] = useState(false);
  const [tenantBusy, setTenantBusy] = useState(false);
  const key = ["rental-occurrences", contract.company_id, contract.id];
  const [today,setToday]=useState(agendaDate);
  useEffect(()=>{
    const update=()=>setToday(agendaDate());
    const timer=window.setInterval(update,60000);
    window.addEventListener('focus',update);
    return ()=>{window.clearInterval(timer);window.removeEventListener('focus',update);};
  },[]);
  const q = useQuery({
    queryKey: [...key, page, status],
    queryFn: async () => {
      let query = supabase
        .from("rental_occurrence")
        .select("*", { count: "exact" })
        .eq("company_id", contract.company_id)
        .eq("contract_id", contract.id);
      if (status) query = query.eq("status", status as RentalOccurrence["status"]);
      const { data, error, count } = await query
        .order("created_at", { ascending: false })
        .order("id")
        .range(page * 10, page * 10 + 9);
      if (error) throw error;
      if(count==null)throw new Error("Não foi possível conferir o total de registros. Tente novamente.");
      return { rows: data, count };
    },
  });
  const save = useMutation({
    mutationFn: async (values: Json) => {
      const { data, error } = await supabase.rpc("zimob_save_occurrence", {
        input: { ...(values as Record<string, Json>), contract_id: contract.id },
      });
      if (error) throw error;
      return data as unknown as RentalOccurrence;
    },
    onSuccess: (data) => {
      setForm(null);
      setView(data);
      qc.invalidateQueries({ queryKey: key });
      qc.invalidateQueries({ queryKey: ["occurrence-agenda", contract.company_id] });
      qc.invalidateQueries({ queryKey: ["occurrence-events", contract.company_id, data.id] });
      toast.success("Atendimento registrado");
    },
    onError: (e) => {
      qc.invalidateQueries({ queryKey: key });
      toast.error(registryError(e));
    },
  });
  return (
    <section className="space-y-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Ocorrências e manutenções</h3>
        <Button disabled={contract.status === "draft"} onClick={() => setForm({})}>
          Nova ocorrência
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Acompanhe problemas, responsáveis e próximos retornos. Orçamentos aprovados aqui não lançam
        descontos ou pagamentos.
      </p>
      {contract.status === "draft" && (
        <p className="text-sm">Ative o contrato para abrir ocorrências.</p>
      )}
      <Label htmlFor="occ-filter">Filtrar situação</Label>
      <select
        id="occ-filter"
        className={selectStyle}
        value={status}
        onChange={(e) => {
          setStatus(e.target.value);
          setPage(0);
        }}
      >
        <option value="">Todas as situações</option>
        {Object.entries(STATUS).map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
      {q.isPending ? (
        <p>Carregando ocorrências…</p>
      ) : q.isError ? (
        <div role="alert">
          <p>{registryError(q.error)}</p>
          <Button variant="outline" onClick={() => q.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <>
          {!q.data.rows.length && <p className="text-sm">Nenhuma ocorrência encontrada.</p>}
          {q.data.rows.map((row) => (
            <article key={row.id} className="space-y-2 rounded-lg border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="font-medium break-words">{row.title}</h4>
                <Badge variant={row.priority === "urgent" ? "destructive" : "secondary"}>
                  {PRIORITY[row.priority]}
                </Badge>
                <Badge variant="outline">{STATUS[row.status]}</Badge>
              </div>
              <p className="text-sm">
                Responsável: {row.responsible}
                {row.due_date && <> · Retorno: {row.due_date.split("-").reverse().join("/")}</>}
              </p>
              <p className={occurrenceOverdue(row,today)?"text-sm font-medium text-destructive":"text-sm text-muted-foreground"}>{occurrenceReturnLabel(row,today)}</p>
              <Button size="sm" variant="outline" onClick={() => setView(row)}>
                Acompanhar ocorrência
              </Button>
            </article>
          ))}
          <div className="flex items-center gap-2">
            <Button variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>
              Anterior
            </Button>
            <span>{page + 1}</span>
            <Button
              variant="outline"
              disabled={(page + 1) * 10 >= q.data.count}
              onClick={() => setPage(page + 1)}
            >
              Próxima
            </Button>
          </div>
        </>
      )}
      <Dialog
        open={!!form}
        onOpenChange={(open) => {
          if (!open && !save.isPending) setForm(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>{form?.row ? "Atualizar ocorrência" : "Nova ocorrência"}</DialogTitle>
            <DialogDescription>
              Contrato {contract.code}. Registre o atendimento e as condições do reparo.
            </DialogDescription>
          </DialogHeader>
          {form && (
            <OccurrenceForm
              key={form.row?.updated_at || "new"}
              row={form.row}
              pending={save.isPending}
              onSave={(values) => save.mutate(values)}
            />
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!view}
        onOpenChange={(open) => {
          if (!open && !documentsBusy && !creditBusy && !checklistBusy && !portalBusy && !tenantBusy) setView(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>{view?.title}</DialogTitle>
            <DialogDescription>
              Contrato {contract.code} · Histórico e acompanhamento.
            </DialogDescription>
          </DialogHeader>
          {view && (
            <>
              <p className="text-sm">
                {CATEGORY[view.category]} · {PRIORITY[view.priority]} · {STATUS[view.status]}
              </p>
              <p className="whitespace-pre-wrap break-words text-sm">{view.description}</p>
              <div className="space-y-1 text-sm">
                <p>Solicitante: {PARTY[view.requester]}</p>
                <p>Responsável: {view.responsible}</p>
                <p>
                  Próximo retorno:{" "}
                  {view.due_date?.split("-").reverse().join("/") || "Não informado"}
                </p>
                <p className={occurrenceOverdue(view,today)?"font-medium text-destructive":"text-muted-foreground"}>{occurrenceReturnLabel(view,today)} · referência de Fortaleza</p>
                <p>Prestador: {view.executor || "Não informado"}</p>
                <p>
                  Orçamento:{" "}
                  {view.estimated_cost == null ? "Não informado" : rentalMoney(view.estimated_cost)}
                </p>
                <p>
                  Responsável pelo custo:{" "}
                  {view.cost_party ? PARTY[view.cost_party] : "Não informado"}
                </p>
              </div>
              {view.approved_at && (
                <p className="rounded-lg border border-brand/30 bg-brand/5 p-3 text-sm">
                  Aprovação registrada em {new Date(view.approved_at).toLocaleString("pt-BR",{timeZone:"America/Fortaleza"})} pelo
                  usuário {view.approved_name}. Consulte a autorização informada no
                  histórico.
                </p>
              )}
              <Button
                variant="outline"
                disabled={documentsBusy || creditBusy || checklistBusy || portalBusy || tenantBusy}
                onClick={() => {
                  setForm({ row: view });
                  setView(null);
                }}
              >
                Atualizar atendimento
              </Button>
              <PortalConversation key={"portal-"+view.id} occurrenceId={view.id} staff onBusyChange={setPortalBusy} />
              <details className="rounded-lg border p-3"><summary className="cursor-pointer font-medium">Mensagens compartilhadas com o locatário</summary><TenantConversation key={'tenant-'+view.id} occurrenceId={view.id} staff onBusyChange={setTenantBusy}/></details>
              <details className="rounded-lg border p-3"><summary className="cursor-pointer font-medium">Histórico interno, tarefas e créditos</summary>
              <OccurrenceChecklist key={"checklist-" + view.id} row={view} disabled={documentsBusy || creditBusy} onBusyChange={setChecklistBusy} />
              <h3 className="font-semibold">Fotos e comprovantes privados</h3>
              <PrivateDocuments companyId={view.company_id} subject={{ occurrence_id: view.id }} disabled={creditBusy || checklistBusy} onBusyChange={setDocumentsBusy} />
              <RentalRepairCredits row={view} disabled={documentsBusy || checklistBusy} onBusyChange={setCreditBusy} onStale={() => {
                qc.invalidateQueries({ queryKey: key });
                setView(null);
              }} /></details>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}


