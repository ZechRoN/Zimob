import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { registryError } from "@/lib/people-property";
import type { OccurrenceTask } from "@/lib/occurrence-checklist";
import type { RentalOccurrence } from "@/lib/rental-occurrences";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type Action = "complete" | "reopen" | "archive" | "restore";
const actions = { complete: "Concluir", reopen: "Desmarcar", archive: "Arquivar", restore: "Restaurar" };

export function OccurrenceChecklist({ row, disabled, onBusyChange }: {
  row: RentalOccurrence;
  disabled: boolean;
  onBusyChange: (busy: boolean) => void;
}) {
  const qc = useQueryClient();
  const key = ["occurrence-checklist", row.company_id, row.id];
  const [title, setTitle] = useState("");
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(0);
  const [confirm, setConfirm] = useState<{ item: OccurrenceTask; action: Action } | null>(null);
  const [note, setNote] = useState("");
  const q = useQuery({
    queryKey: [...key, archived, page],
    queryFn: async () => {
      const base = () => supabase.from("rental_occurrence_task").select("*", { count: "exact" }).eq("company_id", row.company_id).eq("occurrence_id", row.id);
      const [list, total, done] = await Promise.all([
        base().eq("archived", archived).order("created_at").order("id").range(page * 10, page * 10 + 9),
        supabase.from("rental_occurrence_task").select("id", { count: "exact", head: true }).eq("company_id", row.company_id).eq("occurrence_id", row.id).eq("archived", false),
        supabase.from("rental_occurrence_task").select("id", { count: "exact", head: true }).eq("company_id", row.company_id).eq("occurrence_id", row.id).eq("archived", false).eq("done", true),
      ]);
      if (list.error) throw list.error;
      if (total.error) throw total.error;
      if (done.error) throw done.error;
      return { rows: list.data, count: list.count || 0, total: total.count || 0, done: done.count || 0 };
    },
  });
  useEffect(() => {
    if (q.data) setPage((current) => Math.min(current, Math.max(0, Math.ceil(q.data.count / 10) - 1)));
  }, [q.data]);
  const mutation = useMutation({
    mutationFn: async ({ item, action }: { item?: OccurrenceTask; action: Action | "add" }) => {
      const input = item ? { id: item.id, expected: item.version, action, note } : { id: requestId, occurrence_id: row.id, title: title.trim(), action };
      const { error } = await supabase.rpc("zimob_occurrence_task", { input });
      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      if (variables.action === "add") { setTitle(""); setRequestId(crypto.randomUUID()); setArchived(false); setPage(0); }
      setConfirm(null); setNote("");
      qc.invalidateQueries({ queryKey: key });
      qc.invalidateQueries({ queryKey: ["occurrence-events", row.company_id, row.id] });
      toast.success(variables.action === "add" ? "Tarefa adicionada" : "Checklist atualizado");
    },
    onError: (e) => {
      qc.invalidateQueries({ queryKey: key });
      if (registryError(e).includes("Tarefa atualizada")) { setConfirm(null); setNote(""); }
      toast.error(registryError(e));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["occurrence-agenda-checklists", row.company_id] }),
  });
  useEffect(() => { onBusyChange(mutation.isPending); return () => onBusyChange(false); }, [mutation.isPending, onBusyChange]);
  const busy = disabled || mutation.isPending;
  return <section className="space-y-3 rounded-lg border p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Checklist do atendimento</h3><Button variant="outline" size="sm" disabled={busy || q.isFetching} onClick={() => q.refetch()}>Atualizar checklist</Button></div>
    <p className="text-sm text-muted-foreground">Organize as tarefas da equipe. Concluir itens não aprova orçamento, não altera a situação do atendimento e não lança valores. O histórico das tarefas é interno.</p>
    {q.isPending ? <p>Carregando checklist…</p> : q.isError ? <div role="alert"><p>{registryError(q.error)}</p><Button variant="outline" onClick={() => q.refetch()}>Tentar novamente</Button></div> : <>
      <p className="text-sm font-medium">{q.data.done} de {q.data.total} tarefas ativas concluídas</p>
      {!!q.data.total && <div role="progressbar" aria-label="Progresso do checklist" aria-valuemin={0} aria-valuemax={q.data.total} aria-valuenow={q.data.done} className="h-2 w-full overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-brand" style={{ width: `${q.data.done / q.data.total * 100}%` }} /></div>}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={archived} disabled={busy} onChange={(e) => { setArchived(e.target.checked); setPage(0); }} />Mostrar tarefas arquivadas</label>
      {!q.data.rows.length && <p className="text-sm">Nenhuma tarefa {archived ? "arquivada" : "ativa"}.</p>}
      {q.data.rows.map((item) => <article key={item.id} className="space-y-2 rounded-lg border p-3">
        <p className={`break-words text-sm font-medium ${item.done ? "text-muted-foreground line-through" : ""}`}>{item.done ? "✓ " : "○ "}{item.title}</p>
        <p className="text-xs text-muted-foreground">{item.done ? `Concluída por ${item.completed_name} em ${new Date(item.completed_at!).toLocaleString("pt-BR")}` : "Pendente"}</p>
        <div className="flex flex-wrap gap-2">
          {!item.archived && <Button size="sm" variant="outline" disabled={busy} onClick={() => {
            if (!item.done) mutation.mutate({ item, action: "complete" });
            else { setConfirm({ item, action: "reopen" }); setNote(""); }
          }}>{item.done ? "Desmarcar tarefa" : "Concluir tarefa"}</Button>}
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => { setConfirm({ item, action: item.archived ? "restore" : "archive" }); setNote(""); }}>{item.archived ? "Restaurar tarefa" : "Arquivar tarefa"}</Button>
        </div>
      </article>)}
      <div className="flex items-center justify-end gap-2"><Button variant="outline" disabled={busy || !page} onClick={() => setPage(page - 1)}>Anterior</Button><span className="text-sm">Página {page + 1}</span><Button variant="outline" disabled={busy || (page + 1) * 10 >= q.data.count} onClick={() => setPage(page + 1)}>Próxima</Button></div>
    </>}
    {confirm && <form className="space-y-2 rounded-lg border p-3" onSubmit={(e) => { e.preventDefault(); mutation.mutate(confirm); }}>
      <p className="text-sm break-words">{actions[confirm.action]} “{confirm.item.title}”? O histórico será preservado.</p>
      <Label htmlFor="task-reason">Justificativa da tarefa</Label><Textarea id="task-reason" required minLength={3} maxLength={1000} value={note} disabled={busy} onChange={(e) => setNote(e.target.value)} />
      <Button disabled={busy}>Confirmar {actions[confirm.action].toLowerCase()}</Button><Button type="button" variant="ghost" disabled={busy} onClick={() => setConfirm(null)}>Voltar</Button>
    </form>}
    <form className="space-y-2 border-t pt-3" onSubmit={(e) => { e.preventDefault(); mutation.mutate({ action: "add" }); }}>
      <Label htmlFor="task-title">Nova tarefa</Label><Input id="task-title" placeholder="Ex.: solicitar orçamento, conferir recibo" value={title} required minLength={3} maxLength={200} disabled={busy || q.isPending || q.isError} onChange={(e) => {
        if (e.target.value.trim() !== title.trim()) setRequestId(crypto.randomUUID());
        setTitle(e.target.value);
      }} />
      <Button disabled={busy || q.isPending || q.isError || (q.data?.total || 0) >= 50}>Adicionar tarefa</Button><p className="text-xs text-muted-foreground">Até 50 tarefas ativas por ocorrência. Para corrigir uma tarefa, arquive e adicione a nova.</p>
    </form>
  </section>;
}
