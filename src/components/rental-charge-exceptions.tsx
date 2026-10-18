import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { type RentalCharge, rentalMoney } from "@/lib/rentals";
import { registryError } from "@/lib/people-property";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function RentalChargeExceptions({ charge }: { charge: RentalCharge }) {
  const [month, setMonth] = useState(charge.start_month.slice(0, 7));
  const [page, setPage] = useState(0);
  const [confirmReset, setConfirmReset] = useState(false);
  const qc = useQueryClient();
  const key = ["rental-exceptions", charge.company_id, charge.id];
  const valid =
    /^(19|20|21)\d{2}-(0[1-9]|1[0-2])$/.test(month) &&
    month >= charge.start_month.slice(0, 7) &&
    month <= charge.end_month.slice(0, 7);
  const current = useQuery({
    queryKey: [...key, month],
    enabled: valid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("rental_charge_exception")
        .select("*")
        .eq("company_id", charge.company_id)
        .eq("charge_id", charge.id)
        .eq("month", month + "-01")
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const history = useQuery({
    queryKey: [...key, "history", page],
    queryFn: async () => {
      const { data, error, count } = await supabase
        .from("rental_charge_exception")
        .select("*", { count: "exact" })
        .eq("company_id", charge.company_id)
        .eq("charge_id", charge.id)
        .order("month", { ascending: false })
        .range(page * 10, page * 10 + 9);
      if (error) throw error;
      return { rows: data, count: count || 0 };
    },
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: key });
    qc.invalidateQueries({ queryKey: ["rental-preview", charge.company_id, charge.contract_id] });
  };
  const save = useMutation({
    mutationFn: async (data: FormData | null) => {
      if (!valid) throw new Error("Escolha uma competência dentro da vigência do encargo.");
      if (!data) {
        if (!current.data) throw new Error("Ajuste não encontrado.");
        const { error } = await supabase
          .from("rental_charge_exception")
          .update({ archived: true })
          .eq("company_id", charge.company_id)
          .eq("id", current.data.id)
          .select("id")
          .single();
        if (error) throw error;
        return;
      }
      const reason = String(data.get("reason") || "").trim();
      if (reason.length < 3)
        throw new Error("Informe a justificativa com pelo menos três caracteres.");
      const action = String(data.get("action")) as "skip" | "replace";
      const raw = String(data.get("amount") || "").trim();
      const amount = action === "replace" ? Number(raw) : null;
      if (
        action === "replace" &&
        (!raw || !Number.isFinite(amount) || amount! < 0 || amount! > 999999999.99)
      )
        throw new Error("Informe o valor final do encargo, maior ou igual a zero.");
      const payload = { action, amount, reason, archived: false };
      const request = current.data
        ? supabase
            .from("rental_charge_exception")
            .update(payload)
            .eq("company_id", charge.company_id)
            .eq("id", current.data.id)
        : supabase
            .from("rental_charge_exception")
            .insert({
              ...payload,
              company_id: charge.company_id,
              charge_id: charge.id,
              month: month + "-01",
            });
      const { error } = await request.select("id").single();
      if (error) throw error;
    },
    onSuccess: () => {
      refresh();
      setConfirmReset(false);
      toast.success("Competência atualizada. Confira a prévia.");
    },
    onError: (e) => {
      refresh();
      toast.error(
        e && "code" in e && e.code === "23505"
          ? "Este mês foi alterado por outra operação. Recarregue e confira o ajuste."
          : registryError(e),
      );
    },
  });
  return (
    <section className="space-y-3 rounded-lg border border-brand/25 bg-brand/5 p-3">
      <h5 className="font-medium">Ajuste por competência</h5>
      <p className="text-sm text-muted-foreground">
        Altere somente um mês. O valor substituto é final, sem aplicar novamente proporcionalidade.
        Os demais meses seguem a regra do encargo.
      </p>
      <div>
        <Label htmlFor={"exception-month-" + charge.id}>Mês do ajuste</Label>
        <Input
          id={"exception-month-" + charge.id}
          type="month"
          value={month}
          min={charge.start_month.slice(0, 7)}
          max={charge.end_month.slice(0, 7)}
          disabled={save.isPending}
          onChange={(e) => {
            setMonth(e.target.value);
            setConfirmReset(false);
          }}
        />
      </div>
      {!valid ? (
        <p role="alert">Escolha um mês dentro da vigência do encargo.</p>
      ) : current.isPending ? (
        <p>Carregando ajuste…</p>
      ) : current.isError ? (
        <div role="alert">
          <p>{registryError(current.error)}</p>
          <Button variant="outline" onClick={() => current.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <>
          <p className="text-sm">
            {current.data && !current.data.archived
              ? "Há um ajuste ativo nesta competência."
              : "Esta competência segue a regra mensal."}
          </p>
          <form
            key={month + (current.data?.updated_at || "")}
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate(new FormData(e.currentTarget));
            }}
          >
            <fieldset disabled={save.isPending} className="space-y-3">
              <div>
                <Label htmlFor={"exception-action-" + charge.id}>Ação neste mês</Label>
                <select
                  id={"exception-action-" + charge.id}
                  name="action"
                  required
                  defaultValue={current.data?.action || ""}
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">Selecione</option>
                  <option value="skip">Não cobrar este encargo</option>
                  <option value="replace">Substituir o valor deste encargo</option>
                </select>
              </div>
              <div>
                <Label htmlFor={"exception-amount-" + charge.id}>
                  Valor final se substituir (R$)
                </Label>
                <Input
                  id={"exception-amount-" + charge.id}
                  name="amount"
                  type="number"
                  min="0"
                  max="999999999.99"
                  step="0.01"
                  defaultValue={current.data?.amount ?? ""}
                />
              </div>
              <div>
                <Label htmlFor={"exception-reason-" + charge.id}>Justificativa do ajuste</Label>
                <Textarea
                  id={"exception-reason-" + charge.id}
                  name="reason"
                  required
                  minLength={3}
                  maxLength={1000}
                  defaultValue={current.data?.reason || ""}
                />
              </div>
              <Button type="submit">{save.isPending ? "Salvando…" : "Salvar ajuste do mês"}</Button>
            </fieldset>
          </form>
          {current.data && !current.data.archived && (
            <Button
              variant="outline"
              disabled={save.isPending}
              onClick={() => setConfirmReset(true)}
            >
              Restaurar regra mensal
            </Button>
          )}
          {confirmReset && (
            <div role="alert" className="space-y-2">
              <p>Remover o ajuste de {month} e recalcular com a regra mensal?</p>
              <Button disabled={save.isPending} onClick={() => save.mutate(null)}>
                Confirmar restauração
              </Button>
              <Button
                variant="ghost"
                disabled={save.isPending}
                onClick={() => setConfirmReset(false)}
              >
                Cancelar
              </Button>
            </div>
          )}
        </>
      )}
      <h6 className="text-sm font-medium">Competências com ajustes registrados</h6>
      {history.isPending ? (
        <p>Carregando…</p>
      ) : history.isError ? (
        <p role="alert">{registryError(history.error)}</p>
      ) : (
        <>
          {!history.data.rows.length && (
            <p className="text-sm text-muted-foreground">Nenhum ajuste registrado.</p>
          )}
          {history.data.rows.map((row) => (
            <div key={row.id} className="rounded-md border bg-background p-2 text-sm">
              <p>
                {row.month.slice(0, 7)} ·{" "}
                {row.archived
                  ? "Regra mensal restaurada"
                  : row.action === "skip"
                    ? "Não cobrar"
                    : rentalMoney(row.amount!)}
              </p>
              <p className="whitespace-pre-wrap break-words text-muted-foreground">{row.reason}</p>
              <Button
                size="sm"
                variant="ghost"
                disabled={save.isPending}
                onClick={() => {
                  setMonth(row.month.slice(0, 7));
                  setConfirmReset(false);
                }}
              >
                Consultar mês
              </Button>
            </div>
          ))}
          {history.data.count > 10 && (
            <div className="flex gap-2">
              <Button variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>
                Anterior
              </Button>
              <Button
                variant="outline"
                disabled={(page + 1) * 10 >= history.data.count}
                onClick={() => setPage(page + 1)}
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
