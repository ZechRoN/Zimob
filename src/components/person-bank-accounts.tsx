import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { type Person, normalizeDocument, registryError } from "@/lib/people-property";
import type { BankAccount } from "@/lib/private-registry";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function PersonBankAccounts({ person }: { person: Person }) {
  const qc = useQueryClient();
  const [showArchived, setShowArchived] = useState(false);
  const [adding, setAdding] = useState(false);
  const [confirm, setConfirm] = useState<BankAccount | null>(null);
  const [page, setPage] = useState(0);
  const key = ["bank-accounts", person.company_id, person.id];
  const q = useQuery({
    queryKey: [...key, showArchived, page],
    queryFn: async () => {
      const { data, error, count } = await supabase
        .from("person_bank_account")
        .select("*", { count: "exact" })
        .eq("company_id", person.company_id)
        .eq("person_id", person.id)
        .eq("archived", showArchived)
        .order("created_at", { ascending: false })
        .order("id")
        .range(page * 10, page * 10 + 9);
      if (error) throw error;
      return { rows: data, count: count || 0 };
    },
  });
  const save = useMutation({
    mutationFn: async (form: HTMLFormElement) => {
      const values = new FormData(form);
      const value = (name: string) => String(values.get(name) || "").trim();
      const document = normalizeDocument(value("holder_document"));
      if (!/^([0-9]{11}|[A-Z0-9]{12}[0-9]{2})$/.test(document))
        throw new Error("Informe o CPF ou CNPJ completo do titular.");
      const { error } = await supabase
        .from("person_bank_account")
        .insert({
          company_id: person.company_id,
          person_id: person.id,
          bank: value("bank"),
          agency: value("agency"),
          account: value("account"),
          account_type: value("account_type") as BankAccount["account_type"],
          holder_name: value("holder_name"),
          holder_document: document,
        });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: key });
      setAdding(false);
      toast.success("Conta cadastrada");
    },
    onError: (e) => toast.error(registryError(e)),
  });
  const archive = useMutation({
    mutationFn: async (row: BankAccount) => {
      const { error } = await supabase
        .from("person_bank_account")
        .update({ archived: !row.archived })
        .eq("id", row.id)
        .eq("company_id", person.company_id)
        .select("id")
        .single();
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: key });
      setConfirm(null);
      setPage(0);
    },
    onError: (e) => toast.error(registryError(e)),
  });
  const field = (name: string, label: string, limit: number, initial = "") => (
    <div key={name}>
      <Label htmlFor={"bank-" + name}>{label}</Label>
      <Input id={"bank-" + name} name={name} required maxLength={limit} defaultValue={initial} />
    </div>
  );
  return (
    <section className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Contas para futuros repasses. O cadastro não valida a titularidade nem realiza
        transferências. Para corrigir dados, arquive a conta e cadastre outra.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={person.archived || adding} onClick={() => setAdding(true)}>
          Cadastrar conta
        </Button>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => {
              setShowArchived(e.target.checked);
              setPage(0);
            }}
          />
          Mostrar arquivadas
        </label>
      </div>
      {adding && (
        <form
          className="space-y-3 rounded-lg border p-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(e.currentTarget);
          }}
        >
          <fieldset disabled={save.isPending} className="grid gap-3 sm:grid-cols-2">
            {field("bank", "Banco / instituição", 120)}
            {field("agency", "Agência (com dígito, se houver)", 20)}
            {field("account", "Conta com dígito", 40)}
            <div>
              <Label htmlFor="bank-type">Tipo de conta</Label>
              <select
                id="bank-type"
                name="account_type"
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="corrente">Corrente</option>
                <option value="poupanca">Poupança</option>
                <option value="pagamento">Pagamento</option>
              </select>
            </div>
            {field("holder_name", "Nome do titular", 160, person.name)}
            {field("holder_document", "CPF/CNPJ do titular", 18, person.document || "")}
            <Button type="submit">{save.isPending ? "Salvando…" : "Salvar conta"}</Button>
            <Button type="button" variant="outline" onClick={() => setAdding(false)}>
              Cancelar
            </Button>
          </fieldset>
        </form>
      )}
      {confirm && (
        <div role="alert" className="space-y-2 rounded-lg border p-3">
          <p>
            {confirm.archived ? "Reativar" : "Arquivar"} a conta {confirm.bank}, final{" "}
            {confirm.account.slice(-4)}?
          </p>
          <div className="flex gap-2">
            <Button disabled={archive.isPending} onClick={() => archive.mutate(confirm)}>
              Confirmar
            </Button>
            <Button variant="outline" disabled={archive.isPending} onClick={() => setConfirm(null)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
      {q.isPending ? (
        <p>Carregando contas…</p>
      ) : q.isError ? (
        <div role="alert">
          <p>{registryError(q.error)}</p>
          <Button variant="outline" onClick={() => q.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <>
          {!q.data.rows.length && (
            <p className="text-sm text-muted-foreground">
              Nenhuma conta {showArchived ? "arquivada" : "ativa"}.
            </p>
          )}
          {q.data.rows.map((row) => (
            <article key={row.id} className="space-y-2 rounded-lg border p-3 break-words">
              <h3 className="font-medium">
                {row.bank} · {row.account_type}
              </h3>
              <p className="text-sm">
                Agência {row.agency} · Conta {row.account}
              </p>
              <p className="text-sm">
                {row.holder_name} · {row.holder_document}
              </p>
              <p className="text-xs text-muted-foreground">Titularidade não verificada</p>
              <Button
                variant="outline"
                size="sm"
                disabled={archive.isPending}
                onClick={() => setConfirm(row)}
              >
                {row.archived ? "Reativar" : "Arquivar"}
              </Button>
            </article>
          ))}
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>
              Anterior
            </Button>
            <span className="text-sm">{page + 1}</span>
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
