import { useState } from "react";
import type { RentalContract } from "@/lib/rentals";
import { MoneyInput } from "@/components/money-input";
import { Label } from "@/components/ui/label";

export function AdminFeeFields({
  contract,
  idPrefix = "admin",
}: {
  contract?: Pick<
    RentalContract,
    "admin_rate" | "admin_fee_type" | "admin_fixed_amount" | "admin_fixed_prorate"
  >;
  idPrefix?: string;
}) {
  const [mode, setMode] = useState(contract ? contract.admin_fee_type || "percentage" : "");
  return (
    <div className="space-y-3 rounded-lg border p-3">
      <div>
        <Label htmlFor={`${idPrefix}-type`}>Tipo de administração</Label>
        <select
          id={`${idPrefix}-type`}
          name="admin_fee_type"
          required
          value={mode}
          onChange={(e) => setMode(e.target.value)}
          className="h-10 w-full rounded-md border bg-background px-3 text-sm"
        >
          <option value="">Selecione o tipo</option>
          <option value="percentage">Percentual sobre o aluguel</option>
          <option value="fixed">Valor fixo mensal</option>
        </select>
      </div>
      {mode === "percentage" && (
        <div>
          <Label htmlFor={`${idPrefix}-rate`}>Administração (%)</Label>
          <MoneyInput
            id={`${idPrefix}-rate`}
            name="admin_rate"
            required
            min="0"
            max="100"
            defaultValue={contract?.admin_rate ?? ""}
          />
        </div>
      )}
      {mode === "fixed" && (
        <>
          <div>
            <Label htmlFor={`${idPrefix}-amount`}>Administração mensal (R$)</Label>
            <MoneyInput
              id={`${idPrefix}-amount`}
              name="admin_fixed_amount"
              required
              min="0"
              defaultValue={contract?.admin_fixed_amount ?? ""}
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="admin_fixed_prorate"
              defaultChecked={contract?.admin_fixed_prorate ?? false}
            />
            Proporcional aos dias de ocupação nos meses parciais
          </label>
          <p className="text-xs text-muted-foreground">
            Sem esta opção, o valor fixo é cobrado integralmente em cada competência com ocupação.
            Encargos não integram a administração.
          </p>
        </>
      )}
    </div>
  );
}
