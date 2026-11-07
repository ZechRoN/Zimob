import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { RentalContract, RentalTerms } from "@/lib/rentals";
import { registryError } from "@/lib/people-property";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MoneyInput } from "@/components/money-input";
import { AdminFeeFields } from "@/components/admin-fee-fields";
import { rentalTermsInput } from "@/lib/rental-input";
import { RegistryCodeField } from "@/components/registry-code-field";

function PartySelect({
  companyId,
  name,
  label,
  value,
  role,
}: {
  companyId: string;
  name: string;
  label: string;
  value?: string;
  role: "property" | "landlord" | "tenant";
}) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(value || "");
  const q = useQuery({
    queryKey: ["rental-options", companyId, role, search, selected],
    queryFn: async () => {
      const term = search.replace(/[%_]/g, "").slice(0, 100);
      if (role === "property") {
        const { data, error } = await supabase
          .from("property")
          .select("id,title")
          .eq("company_id", companyId)
          .ilike("title", "%" + term + "%")
          .order("title")
          .order("id")
          .limit(30);
        if (error) throw error;
        if (selected && !data.some((row) => row.id === selected)) {
          const current = await supabase
            .from("property")
            .select("id,title")
            .eq("company_id", companyId)
            .eq("id", selected)
            .single();
          if (current.error) throw current.error;
          data.unshift(current.data);
        }
        return data.map((row) => ({ id: row.id, label: row.title }));
      }
      const { data, error } = await supabase
        .from("person")
        .select("id,name")
        .eq("company_id", companyId)
        .eq("archived", false)
        .overlaps("roles", role === "landlord" ? ["locador", "proprietario"] : ["locatario"])
        .ilike("name", "%" + term + "%")
        .order("name")
        .order("id")
        .limit(30);
      if (error) throw error;
      if (selected && !data.some((row) => row.id === selected)) {
        const current = await supabase
          .from("person")
          .select("id,name")
          .eq("company_id", companyId)
          .eq("id", selected)
          .single();
        if (current.error) throw current.error;
        data.unshift(current.data);
      }
      return data.map((row) => ({ id: row.id, label: row.name }));
    },
  });
  return (
    <div className="space-y-1">
      <Label htmlFor={name}>{label}</Label>
      <Input
        aria-label={"Pesquisar " + label.toLowerCase()}
        placeholder="Digite para buscar (até 30 resultados)"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <select
        id={name}
        name={name}
        required
        value={selected}
        onChange={(e) => setSelected(e.target.value)}
        className="h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm"
      >
        <option value="">Selecione</option>
        {q.data?.map((row) => (
          <option key={row.id} value={row.id}>
            {row.label}
          </option>
        ))}
      </select>
      {q.isPending && <p className="text-xs">Buscando…</p>}
      {q.isError && (
        <p role="alert" className="text-sm">
          {registryError(q.error)}
        </p>
      )}
    </div>
  );
}

export function RentalContractForm({
  companyId,
  contract,
  pending,
  onSave,
}: {
  companyId: string;
  contract?: RentalContract;
  pending: boolean;
  onSave: (terms: RentalTerms) => void;
}) {
  const [error, setError] = useState("");
  const field = (
    name: Exclude<keyof RentalTerms, "waive_first_admin" | "admin_fixed_prorate">,
    label: string,
    type = "text",
    props = {},
  ) => (
    <div key={name}>
      <Label htmlFor={"contract-" + name}>{label}</Label>
      <Input
        id={"contract-" + name}
        name={name}
        type={type}
        defaultValue={contract?.[name] ?? ""}
        required
        {...props}
      />
    </div>
  );
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        try {
          setError("");
          onSave(
            rentalTermsInput(
              Object.fromEntries([...data].map(([key, value]) => [key, String(value)])),
              data.get("waive_first_admin") === "on",
              data.get("admin_fixed_prorate") === "on",
            ),
          );
        } catch (error) {
          setError((error as Error).message);
        }
      }}
    >
      <fieldset disabled={pending} className="space-y-4">
        <div className="rounded-lg border p-3 space-y-2">
          <Label htmlFor="letting-rate">Taxa de locação na primeira competência (%)</Label>
          <Input
            id="letting-rate"
            name="letting_rate"
            type="number"
            min="0"
            max="100"
            step="0.01"
            defaultValue={contract?.letting_rate ?? 0}
            required
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              name="waive_first_admin"
              type="checkbox"
              defaultChecked={contract?.waive_first_admin ?? false}
            />
            Dispensar administração na primeira competência
          </label>
          <p className="text-xs text-muted-foreground">
            A taxa é descontada do locador e calculada sobre o aluguel da primeira competência,
            inclusive quando proporcional. Nos meses seguintes vale a administração normal.
          </p>
        </div>
        <RegistryCodeField companyId={companyId} kind="contract" initialCode={contract?.code} />
        <PartySelect
          companyId={companyId}
          name="property_id"
          label="Imóvel"
          value={contract?.property_id}
          role="property"
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <PartySelect
            companyId={companyId}
            name="landlord_id"
            label="Locador"
            value={contract?.landlord_id}
            role="landlord"
          />
          <PartySelect
            companyId={companyId}
            name="tenant_id"
            label="Locatário"
            value={contract?.tenant_id}
            role="tenant"
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {field("start_date", "Início (inclusive)", "date", {
            min: "1900-01-01",
            max: "2199-12-31",
          })}
          {field("end_date", "Fim previsto (inclusive)", "date", {
            min: "1900-01-01",
            max: "2199-12-31",
          })}
          <div>
            <Label htmlFor="contract-rent">Aluguel mensal (R$)</Label>
            <MoneyInput
              id="contract-rent"
              name="rent"
              required
              min="0.01"
              defaultValue={contract?.rent ?? ""}
            />
          </div>
          <AdminFeeFields contract={contract} />
          {field("due_day", "Dia do vencimento", "number", { min: 1, max: 31, step: 1 })}
          <div>
            <Label htmlFor="due_month_offset">Mês do vencimento</Label>
            <select
              id="due_month_offset"
              name="due_month_offset"
              required
              defaultValue={contract?.due_month_offset ?? ""}
              className="h-10 w-full rounded-md border bg-background px-3 text-sm"
            >
              <option value="">Selecione</option>
              <option value="0">Na própria competência</option>
              <option value="1">No mês seguinte</option>
            </select>
          </div>
        </div>
        <div>
          <Label htmlFor="proration">Aluguel em mês parcial</Label>
          <select
            id="proration"
            name="proration"
            required
            defaultValue={contract?.proration || ""}
            className="h-10 w-full rounded-md border bg-background px-3 text-sm"
          >
            <option value="">Selecione a regra acordada</option>
            <option value="actual_days">Proporcional aos dias reais do mês</option>
            <option value="full_month">Integral quando houver ocupação no mês</option>
          </select>
        </div>
        <p className="text-xs text-muted-foreground">
          Quando percentual, a administração incide no aluguel calculado, sem encargos. A taxa fixa
          segue a regra mensal escolhida. Vencimentos em dias inexistentes passam para o último dia
          do mês. Após ativar, use reajustes e aditivos para registrar alterações com histórico.
        </p>
        <div>
          <Label htmlFor="contract-notes">Observações</Label>
          <Textarea
            id="contract-notes"
            name="notes"
            maxLength={4000}
            defaultValue={contract?.notes || ""}
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit">{pending ? "Salvando…" : "Salvar rascunho"}</Button>
      </fieldset>
    </form>
  );
}
