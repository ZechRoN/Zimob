import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import {
  type RentalContract,
  type RentalReview,
  rentalMoney,
  rentalError,
  adminFeeLabel,
} from "@/lib/rentals";
import { type RentalRevision, REVISION_KINDS, adjustedRent } from "@/lib/rental-revisions";
import { dateBR, dateTimeBR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AdminFeeFields } from "@/components/admin-fee-fields";
import { MoneyInput } from "@/components/money-input";
import { parseDecimalInput } from "@/lib/money-input";

export function RentalRevisions({
  contract,
  onSaved,
}: {
  contract: RentalContract;
  onSaved: (contract: RentalContract) => void;
}) {
  const qc = useQueryClient();
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState<RentalRevision["kind"]>("adjustment");
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const history = useQuery({
    queryKey: ["rental-revisions", contract.id, page],
    queryFn: async () => {
      const { data, error, count } = await supabase
        .from("rental_contract_revision")
        .select("*", { count: "exact" })
        .eq("company_id", contract.company_id)
        .eq("contract_id", contract.id)
        .order("revision", { ascending: false })
        .range(page * 10, page * 10 + 9);
      if (error) throw error;
      return { rows: data, count: count ?? 0 };
    },
  });
  const latest = useQuery({
    queryKey: ["rental-revisions-latest", contract.id],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("rental_contract_revision")
        .select("*")
        .eq("company_id", contract.company_id)
        .eq("contract_id", contract.id)
        .order("revision", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const terms = useQuery({
    queryKey: ["rental-revision-terms", contract.id, month, latest.data?.revision],
    enabled: open && /^(19|20|21)\d{2}-(0[1-9]|1[0-2])$/.test(month) && latest.isSuccess,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("zimob_rental_review", {
        input: { contract_id: contract.id, month },
      });
      if (error) throw error;
      return (data as unknown as RentalReview).contract;
    },
  });
  return (
    <section className="space-y-3 rounded-xl border p-4">
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <h3 className="font-semibold">Reajustes, aditivos e renovação</h3>
          <p className="text-sm text-muted-foreground">
            Alterações por competência, com histórico preservado.
          </p>
        </div>
        {contract.status === "active" && (
          <Button variant="outline" disabled={busy} onClick={() => setOpen((v) => !v)}>
            {open ? "Fechar formulário" : "Nova alteração"}
          </Button>
        )}
      </div>
      {open && (
        <div className="space-y-4 border-y py-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="revision-kind">Tipo da alteração</Label>
              <select
                id="revision-kind"
                disabled={busy}
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                value={kind}
                onChange={(e) => setKind(e.target.value as RentalRevision["kind"])}
              >
                {Object.entries(REVISION_KINDS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="revision-month">Aplicar a partir da competência</Label>
              <Input
                id="revision-month"
                disabled={busy}
                type="month"
                min={contract.start_date.slice(0, 7)}
                max="2199-12"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            O valor vale desde o primeiro dia do mês escolhido. A troca da competência recarrega os
            termos vigentes nesse mês. Meses com fechamento aprovado precisam ser conferidos e
            cancelados antes da alteração.
          </p>
          {!/^(19|20|21)\d{2}-(0[1-9]|1[0-2])$/.test(month) ? (
            <p role="alert">Selecione uma competência válida.</p>
          ) : latest.isError || terms.isError ? (
            <div role="alert">
              <p>{rentalError((latest.error || terms.error) as Error)}</p>
              <Button
                variant="outline"
                onClick={() => {
                  void latest.refetch();
                  void terms.refetch();
                }}
              >
                Tentar novamente
              </Button>
            </div>
          ) : latest.isPending || terms.isPending || terms.isFetching ? (
            <p role="status">Carregando termos e histórico…</p>
          ) : (
            terms.data && (
              <RevisionForm
                key={`${kind}:${month}:${latest.data?.revision ?? 0}`}
                contract={contract}
                terms={terms.data}
                kind={kind}
                month={month}
                expectedRevision={latest.data?.revision ?? 0}
                onBusy={setBusy}
                onSaved={(saved) => {
                  setOpen(false);
                  setPage(0);
                  onSaved(saved);
                  for (const key of [
                    "rental-revisions",
                    "rental-revisions-latest",
                    "rental-revision-terms",
                  ])
                    void qc.invalidateQueries({ queryKey: [key, contract.id] });
                }}
              />
            )
          )}
        </div>
      )}
      {history.isPending ? (
        <p role="status">Carregando histórico…</p>
      ) : history.isError ? (
        <div role="alert">
          <p>{rentalError(history.error)}</p>
          <Button variant="outline" onClick={() => history.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <>
          {!history.data.rows.length && (
            <p className="text-sm text-muted-foreground">
              Nenhuma alteração registrada. Aluguel de origem: {rentalMoney(contract.rent)}.
            </p>
          )}
          {history.data.rows.map((r) => (
            <article key={r.id} className="rounded-lg border p-3 text-sm space-y-1">
              <p className="font-medium">
                #{r.revision} · {REVISION_KINDS[r.kind]} · a partir de{" "}
                {r.effective_month.slice(0, 7).split("-").reverse().join("/")}
              </p>
              <p>
                Aluguel: {rentalMoney(r.previous_terms.rent)} → {rentalMoney(r.rent)} ·
                Administração: {adminFeeLabel(r)}
              </p>
              <p>
                Vencimento: dia {r.due_day}{" "}
                {r.due_month_offset ? "do mês seguinte" : "da competência"}.
              </p>
              {r.new_end_date && (
                <p>
                  Término: {dateBR(r.previous_terms.end_date)} → {dateBR(r.new_end_date)}
                </p>
              )}
              <p className="whitespace-pre-wrap">{r.reason}</p>
              <p className="text-xs text-muted-foreground">
                {r.author_name} · {dateTimeBR(r.created_at)}
              </p>
            </article>
          ))}
          {history.data.count > 10 && (
            <div className="flex items-center justify-between gap-2 text-sm">
              <Button
                size="sm"
                variant="outline"
                disabled={page === 0}
                onClick={() => setPage((v) => v - 1)}
              >
                Anterior
              </Button>
              <span>
                Página {page + 1} · {history.data.count} registros
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={(page + 1) * 10 >= history.data.count}
                onClick={() => setPage((v) => v + 1)}
              >
                Próxima
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function RevisionForm({
  contract,
  terms,
  kind,
  month,
  expectedRevision,
  onBusy,
  onSaved,
}: {
  contract: RentalContract;
  terms: RentalContract;
  kind: RentalRevision["kind"];
  month: string;
  expectedRevision: number;
  onBusy: (busy: boolean) => void;
  onSaved: (contract: RentalContract) => void;
}) {
  const [method, setMethod] = useState("value");
  const [percent, setPercent] = useState("");
  const [request, setRequest] = useState<Record<string, Json> | null>(null);
  let computed: number | null = null;
  try {
    if (percent) computed = adjustedRent(terms.rent, percent);
  } catch {
    /* Validation is shown on submission. */
  }
  const save = useMutation({
    mutationFn: async () => {
      if (!request) throw Error("Confira a alteração antes de confirmar");
      const result = await supabase.rpc("zimob_amend_rental", { input: request });
      if (result.error) throw result.error;
      const { data, error } = await supabase
        .from("rental_contract")
        .select("*")
        .eq("company_id", contract.company_id)
        .eq("id", contract.id)
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      onSaved(data);
      toast.success("Alteração registrada no histórico");
    },
    onError: (error) => toast.error(rentalError(error)),
    onMutate: () => onBusy(true),
    onSettled: () => onBusy(false),
  });
  if (request)
    return (
      <div className="space-y-3 rounded-lg border bg-muted/30 p-4" aria-live="polite">
        <h4 className="font-semibold">Confira antes de confirmar</h4>
        <p className="text-sm">
          {REVISION_KINDS[kind]} · {month.split("-").reverse().join("/")}
        </p>
        <p className="text-sm">
          Aluguel: {rentalMoney(terms.rent)} → {rentalMoney(Number(request.rent))}
        </p>
        <p className="text-sm">
          Administração:{" "}
          {adminFeeLabel({
            admin_rate: Number(request.admin_rate),
            admin_fee_type: request.admin_fee_type === "fixed" ? "fixed" : "percentage",
            admin_fixed_amount: Number(request.admin_fixed_amount || 0),
            admin_fixed_prorate: request.admin_fixed_prorate === true,
          })}{" "}
          · Vencimento: dia {String(request.due_day)}{" "}
          {request.due_month_offset ? "do mês seguinte" : "da competência"}
        </p>
        {request.new_end_date && (
          <p className="text-sm">Novo término: {dateBR(String(request.new_end_date))}</p>
        )}
        <p className="whitespace-pre-wrap text-sm">{String(request.reason)}</p>
        {save.isError && (
          <p role="alert" className="text-sm text-destructive">
            {rentalError(save.error)} Se a conexão caiu, tente confirmar novamente: o mesmo pedido
            não será duplicado.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={save.isPending} onClick={() => setRequest(null)}>
            Voltar e revisar
          </Button>
          <Button disabled={save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? "Registrando…" : "Confirmar alteração"}
          </Button>
        </div>
      </div>
    );
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        try {
          const data = new FormData(e.currentTarget);
          const rent =
            method === "percentage"
              ? adjustedRent(terms.rent, percent)
              : parseDecimalInput(String(data.get("rent") || ""));
          if (rent <= 0) throw Error("O aluguel deve ser maior que zero");
          const feeType =
            kind === "adjustment"
              ? terms.admin_fee_type || "percentage"
              : String(data.get("admin_fee_type"));
          if (feeType !== "percentage" && feeType !== "fixed")
            throw Error("Selecione o tipo de administração");
          setRequest({
            contract_id: contract.id,
            request_id: crypto.randomUUID(),
            expected_revision: expectedRevision,
            kind,
            effective_month: month,
            rent,
            admin_fee_type: feeType,
            admin_rate:
              kind === "adjustment"
                ? terms.admin_rate
                : feeType === "percentage"
                  ? parseDecimalInput(String(data.get("admin_rate") || ""), 100)
                  : 0,
            admin_fixed_amount:
              kind === "adjustment"
                ? terms.admin_fixed_amount || 0
                : feeType === "fixed"
                  ? parseDecimalInput(String(data.get("admin_fixed_amount") || ""))
                  : 0,
            admin_fixed_prorate:
              kind === "adjustment"
                ? terms.admin_fixed_prorate || false
                : feeType === "fixed" && data.get("admin_fixed_prorate") === "on",
            due_day: kind === "adjustment" ? terms.due_day : Number(data.get("due_day")),
            due_month_offset:
              kind === "adjustment" ? terms.due_month_offset : Number(data.get("due_month_offset")),
            reason: String(data.get("reason")),
            new_end_date: kind === "renewal" ? String(data.get("new_end_date")) : null,
          });
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Confira os valores");
        }
      }}
    >
      <p className="text-sm">
        Aluguel vigente na competência: <strong>{rentalMoney(terms.rent)}</strong>.
      </p>
      <div>
        <Label htmlFor="revision-method">Informar novo aluguel por</Label>
        <select
          id="revision-method"
          className="h-10 w-full rounded-md border bg-background px-3 text-sm"
          value={method}
          onChange={(e) => setMethod(e.target.value)}
        >
          <option value="value">Valor em reais</option>
          <option value="percentage">Percentual conferido</option>
        </select>
      </div>
      {method === "percentage" ? (
        <div>
          <Label htmlFor="revision-percent">Percentual de reajuste (%)</Label>
          <Input
            id="revision-percent"
            value={percent}
            onChange={(e) => setPercent(e.target.value)}
            inputMode="decimal"
            required
            placeholder="Ex.: 5,25"
          />
          <p className="mt-1 text-xs text-muted-foreground">
            {computed !== null ? `Novo aluguel: ${rentalMoney(computed)}. ` : ""}Informe o
            percentual já conferido; não há consulta automática de índice.
          </p>
        </div>
      ) : (
        <div>
          <Label htmlFor="revision-rent">Novo aluguel (R$)</Label>
          <MoneyInput
            id="revision-rent"
            name="rent"
            min="0.01"
            max="999999999.99"
            defaultValue={terms.rent}
            required
          />
        </div>
      )}
      {kind !== "adjustment" && (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-3">
            <AdminFeeFields contract={terms} idPrefix="revision-admin" />
          </div>
          <div>
            <Label htmlFor="revision-day">Dia do vencimento</Label>
            <Input
              id="revision-day"
              name="due_day"
              type="number"
              min="1"
              max="31"
              step="1"
              defaultValue={terms.due_day}
              required
            />
          </div>
          <div>
            <Label htmlFor="revision-offset">Mês do vencimento</Label>
            <select
              id="revision-offset"
              name="due_month_offset"
              className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              defaultValue={terms.due_month_offset}
            >
              <option value="0">Da competência</option>
              <option value="1">Mês seguinte</option>
            </select>
          </div>
        </div>
      )}
      {kind === "renewal" && (
        <div>
          <Label htmlFor="revision-end">Novo término do contrato</Label>
          <Input
            id="revision-end"
            name="new_end_date"
            type="date"
            min={contract.end_date}
            max="2199-12-31"
            required
          />
          <p className="text-xs text-muted-foreground mt-1">
            Término atual: {dateBR(contract.end_date)}. A prorrogação mantém imóvel, participantes,
            encargos e documentos; confira a vigência dos encargos para o período prorrogado.
          </p>
        </div>
      )}
      <div>
        <Label htmlFor="revision-reason">Motivo e referência do acordo</Label>
        <textarea
          id="revision-reason"
          name="reason"
          minLength={3}
          maxLength={2000}
          required
          className="min-h-24 w-full rounded-md border bg-background px-3 py-2 text-sm"
          placeholder="Descreva o acordo. Anexe o documento assinado na seção Documentos do contrato."
        />
      </div>
      <Button type="submit">Conferir alteração</Button>
    </form>
  );
}
