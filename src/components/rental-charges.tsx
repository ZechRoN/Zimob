import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  type RentalCharge,
  type RentalContract,
  type RentalParty,
  RENTAL_PARTIES,
} from "@/lib/rentals";
import { registryError } from "@/lib/people-property";
import { rentalMoney as brl } from "@/lib/rentals";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RentalChargeExceptions } from "@/components/rental-charge-exceptions";
import { installmentEndMonth } from "@/lib/rental-installments";

export function RentalCharges({ contract }: { contract: RentalContract }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<RentalCharge | null>(null);
  const [adding, setAdding] = useState(false);
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(0);
  const [confirm, setConfirm] = useState<RentalCharge | null>(null);
  const [exceptionId, setExceptionId] = useState<string | null>(null);
  const [schedule, setSchedule] = useState('period');
  const [firstMonth, setFirstMonth] = useState(''), [installments, setInstallments] = useState('1');
  let installmentEnd = '', installmentError = '';
  if (schedule === 'installments') {
    try { installmentEnd = installmentEndMonth(firstMonth, Number(installments)); }
    catch (e) { installmentError = (e as Error).message; }
  }
  const key = ["rental-charges", contract.company_id, contract.id];
  const q = useQuery({
    queryKey: [...key, archived, page],
    queryFn: async () => {
      const { data, error, count } = await supabase
        .from("rental_charge")
        .select("*", { count: "exact" })
        .eq("company_id", contract.company_id)
        .eq("contract_id", contract.id)
        .eq("archived", archived)
        .order("start_month")
        .order("id")
        .range(page * 10, page * 10 + 9);
      if (error) throw error;
      if (count == null) throw new Error("Não foi possível conferir o total de encargos. Tente novamente.");
      return { rows: data, count };
    },
  });
  useEffect(() => {
    if (q.data) setPage((value) => Math.min(value, Math.max(0, Math.ceil(q.data.count / 10) - 1)));
  }, [q.data]);
  const refresh = () => {
    qc.invalidateQueries({ queryKey: key });
    qc.invalidateQueries({ queryKey: ["rental-preview", contract.company_id, contract.id] });
  };
  const save = useMutation({
    mutationFn: async (form: HTMLFormElement) => {
      const data = new FormData(form);
      const value = (name: string) => String(data.get(name) || "").trim();
      if (value("debtor") === value("creditor"))
        throw new Error("Quem paga e quem recebe devem ser diferentes.");
      const payload = {
        title: value("title"),
        amount: Number(value("amount")),
        debtor: value("debtor") as RentalParty,
        creditor: value("creditor") as RentalParty,
        start_month: value("start_month") + "-01",
        end_month: (!editing && schedule === 'installments' ? installmentEndMonth(value("start_month"), Number(value("installments"))) : value("end_month")) + "-01",
        prorate: value("prorate") === "true",
      };
      const request = editing
        ? supabase
            .from("rental_charge")
            .update(payload)
            .eq("id", editing.id)
            .eq("company_id", contract.company_id)
        : supabase
            .from("rental_charge")
            .insert({ ...payload, company_id: contract.company_id, contract_id: contract.id });
      const { error } = await request.select("id").single();
      if (error) throw error;
    },
    onSuccess: () => {
      refresh();
      setAdding(false);
      setEditing(null);
      toast.success("Encargo salvo. Prévia atualizada.");
    },
    onError: (e) => toast.error(registryError(e)),
  });
  const archive = useMutation({
    mutationFn: async (row: RentalCharge) => {
      const { error } = await supabase
        .from("rental_charge")
        .update({ archived: !row.archived })
        .eq("company_id", contract.company_id)
        .eq("id", row.id)
        .select("id")
        .single();
      if (error) throw error;
    },
    onSuccess: () => {
      refresh();
      setConfirm(null);
      setPage(0);
    },
    onError: (e) => toast.error(registryError(e)),
  });
  const field = (
    name: "title" | "amount" | "start_month" | "end_month",
    label: string,
    type: string,
    props: React.ComponentProps<typeof Input> = {},
  ) => (
    <div>
      <Label htmlFor={"charge-" + name}>{label}</Label>
      <Input
        id={"charge-" + name}
        name={name}
        type={type}
        required
        defaultValue={props.value !== undefined ? undefined :
          type === "month" ? String(editing?.[name] || "").slice(0, 7) : editing?.[name] || ""
        }
        {...props}
      />
    </div>
  );
  return (
    <section className="space-y-3">
      <h3 className="font-semibold">Encargos</h3>
      <p className="text-sm text-muted-foreground">
        Cada encargo vale mensalmente entre as competências indicadas. Para cobrança avulsa, use o
          mesmo mês no início e fim. Alterar ou arquivar recalcula também as prévias históricas.
          Os valores dos fechamentos aprovados permanecem preservados.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button
          variant="outline"
          disabled={adding}
          onClick={() => {
            setEditing(null);
            setSchedule('period');
            setFirstMonth('');
            setInstallments('1');
            setAdding(true);
          }}
        >
          Novo encargo
        </Button>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={archived}
            onChange={(e) => {
              setArchived(e.target.checked);
              setPage(0);
            }}
          />
          Mostrar arquivados
        </label>
      </div>
      {adding && (
        <form
          key={editing?.id || "new"}
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(e.currentTarget);
          }}
          className="rounded-lg border p-3"
        >
          <fieldset disabled={save.isPending} className="grid gap-3 sm:grid-cols-2">
            {!editing && <div className="sm:col-span-2"><Label htmlFor="charge-schedule">Como definir a duração</Label><select id="charge-schedule" className="block h-10 w-full rounded-md border bg-background px-3 text-sm" value={schedule} onChange={(e) => setSchedule(e.target.value)}><option value="period">Informar primeira e última competência</option><option value="installments">Informar quantidade de parcelas mensais</option></select></div>}
            {field("title", "Descrição do encargo", "text", { minLength: 2, maxLength: 160 })}
            {field("amount", !editing && schedule === 'installments' ? "Valor de cada parcela (R$)" : "Valor mensal (R$)", "number", {
              min: "0.01",
              max: "999999999.99",
              step: "0.01",
            })}
            {(["debtor", "creditor"] as const).map((name) => (
              <div key={name}>
                <Label htmlFor={"charge-" + name}>
                  {name === "debtor" ? "Quem paga" : "Quem recebe"}
                </Label>
                <select
                  id={"charge-" + name}
                  name={name}
                  required
                  defaultValue={editing?.[name] || ""}
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">Selecione</option>
                  {Object.entries(RENTAL_PARTIES).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            ))}
            {field("start_month", "Primeira competência", "month", {
              min: "1900-01",
              max: "2199-12",
              ...(!editing ? { value: firstMonth, onChange: (e: React.ChangeEvent<HTMLInputElement>) => setFirstMonth(e.target.value) } : {}),
            })}
            {!editing && schedule === 'installments' ? <>
              <div><Label htmlFor="charge-installments">Quantidade de parcelas mensais</Label><Input id="charge-installments" name="installments" type="number" min="1" max="120" step="1" required value={installments} onChange={(e) => setInstallments(e.target.value)} /></div>
              <p className="text-sm sm:col-span-2" role="status">{installmentError || `Última competência: ${installmentEnd}. ${installments} parcela(s), uma por mês, incluindo a primeira competência.`}</p>
              <p className="text-sm text-muted-foreground sm:col-span-2">O valor informado é o de cada parcela. A prévia considera a vigência do contrato, a escolha de proporcionalidade e os ajustes de competência. Este cadastro não cria boletos nem confirma pagamentos.</p>
            </> : field("end_month", "Última competência", "month", { min: "1900-01", max: "2199-12" })}
            <div>
              <Label htmlFor="charge-prorate">Encargo em mês parcial</Label>
              <select
                id="charge-prorate"
                name="prorate"
                required
                defaultValue={editing ? String(editing.prorate) : ""}
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="">Selecione</option>
                <option value="false">Valor integral</option>
                <option value="true">Proporcional aos dias reais</option>
              </select>
            </div>
            <div className="flex items-end gap-2">
              <Button type="submit" disabled={!editing && schedule === 'installments' && !!installmentError}>{save.isPending ? "Salvando…" : "Salvar encargo"}</Button>
              <Button type="button" variant="ghost" onClick={() => setAdding(false)}>
                Cancelar
              </Button>
            </div>
          </fieldset>
        </form>
      )}
      {confirm && (
        <div role="alert" className="space-y-2 rounded-lg border p-3">
          <p>
            {confirm.archived ? "Restaurar" : "Arquivar"} “{confirm.title}”? Isso recalcula todas as
            prévias atingidas.
          </p>
          <Button disabled={archive.isPending} onClick={() => archive.mutate(confirm)}>
            Confirmar alteração
          </Button>
          <Button variant="ghost" onClick={() => setConfirm(null)}>
            Cancelar
          </Button>
        </div>
      )}
      {q.isPending ? (
        <p>Carregando encargos…</p>
      ) : q.isError ? (
        <div role="alert"><p>{registryError(q.error)}</p><Button variant="outline" onClick={() => q.refetch()}>Tentar novamente</Button></div>
      ) : (
        <>
          <p className="text-sm">{q.data.count} encargo(s) {archived ? "arquivado(s)" : "não arquivado(s)"}.</p>
          {!q.data.rows.length && <p className="text-sm">Nenhum encargo encontrado.</p>}
          {q.data.rows.map((row) => (
            <article key={row.id} className="space-y-2 rounded-lg border p-3">
              <h4 className="font-medium">
                {row.title} · {brl(row.amount)}
              </h4>
              <p className="text-sm">
                {RENTAL_PARTIES[row.debtor]} → {RENTAL_PARTIES[row.creditor]} ·{" "}
                {row.start_month.slice(0, 7)} a {row.end_month.slice(0, 7)} ·{" "}
                {row.prorate ? "Proporcional" : "Integral"}
              </p>
              <div className="flex flex-wrap gap-2">
                {!row.archived && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setExceptionId(exceptionId === row.id ? null : row.id)}
                  >
                    {exceptionId === row.id ? "Fechar ajustes" : "Ajustar competência"}
                  </Button>
                )}
                {!row.archived && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={save.isPending}
                    onClick={() => {
                      setEditing(row);
                      setAdding(true);
                    }}
                  >
                    Editar encargo
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={archive.isPending}
                  onClick={() => setConfirm(row)}
                >
                  {row.archived ? "Restaurar encargo" : "Arquivar encargo"}
                </Button>
              </div>
              {exceptionId === row.id && !row.archived && <RentalChargeExceptions charge={row} />}
            </article>
          ))}
          <div className="flex items-center justify-end gap-2">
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
    </section>
  );
}
