import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

type Plan = Database["public"]["Enums"]["plano_enum"];
const labels: Record<Plan, string> = { starter: "Starter", pro: "Pro", enterprise: "Enterprise" };

export function CompanyPlanForm({
  company,
  onSaved,
}: {
  company: { id: string; plano: Plan };
  onSaved: (plan: Plan) => void;
}) {
  const [plan, setPlan] = useState<Plan>(company.plano);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const qc = useQueryClient();
  return (
    <form
      className="space-y-3 rounded-xl border p-4"
      onSubmit={async (event) => {
        event.preventDefault();
        if (saving || plan === company.plano) return;
        setSaving(true);
        setError("");
        try {
          // Compare the original plan so an outdated open panel cannot overwrite a newer change.
          const result = await supabase
            .from("company")
            .update({ plano: plan })
            .eq("id", company.id)
            .eq("plano", company.plano)
            .select("plano")
            .single();
          if (result.error) throw result.error;
          if (!result.data) throw new Error("Não foi possível confirmar a alteração.");
          onSaved(result.data.plano);
          void qc.invalidateQueries({ queryKey: ["master-list"] });
          void qc.invalidateQueries({ queryKey: ["master-painel"] });
          void qc.invalidateQueries({ queryKey: ["current-user"] });
          toast.success("Plano da imobiliária atualizado");
        } catch (cause) {
          const failure = cause as { code?: string; message?: string };
          if (failure.code === "PGRST116")
            void qc.invalidateQueries({ queryKey: ["master-list"] });
          setError(
            failure.code === "PGRST116"
              ? "Os dados mudaram ou a imobiliária não está acessível. Feche os detalhes e abra a imobiliária novamente para conferir o plano atual."
              : failure.message || "Não foi possível atualizar o plano. Tente novamente.",
          );
        } finally {
          setSaving(false);
        }
      }}
    >
      <div className="space-y-1">
        <Label htmlFor="company-plan">Alterar plano</Label>
        <p className="text-xs text-muted-foreground">Plano atual: {labels[company.plano]}</p>
        <select
          id="company-plan"
          value={plan}
          disabled={saving}
          onChange={(event) => {
            setPlan(event.target.value as Plan);
            setError("");
          }}
          className="h-11 w-full rounded-md border bg-background px-3 text-sm"
        >
          {Object.entries(labels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      {plan !== company.plano && (
        <p className="text-sm" role="status">
          {labels[company.plano]} → {labels[plan]}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        A alteração entra em vigor ao salvar. Validade e situação da conta permanecem como estão;
        ajuste esses campos separadamente quando necessário.
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={saving || plan === company.plano}>
        {saving ? "Salvando…" : "Salvar plano"}
      </Button>
    </form>
  );
}
