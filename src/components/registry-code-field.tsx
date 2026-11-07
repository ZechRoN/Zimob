import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = {
  companyId: string;
  kind: "property" | "contract";
  initialCode?: string | null;
  propertyType?: string;
  label?: string;
};

export function RegistryCodeField({ companyId, kind, initialCode, propertyType, label }: Props) {
  const [value, setValue] = useState(initialCode || "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const generated = useRef(false),
    previousType = useRef(propertyType),
    request = useRef(0);
  const generate = useCallback(async () => {
    const current = ++request.current;
    setPending(true);
    setError("");
    setValue("");
    try {
      const { data, error } = await supabase.rpc("zimob_next_registry_code", {
        input: { company_id: companyId, kind, property_type: propertyType },
      });
      if (current !== request.current) return;
      if (error) throw error;
      if (typeof data !== "string" || !data) throw new Error("Não foi possível gerar um código.");
      generated.current = true;
      setValue(data);
    } catch (error) {
      if (current === request.current)
        setError(
          error instanceof Error
            ? error.message
            : (error as { message?: string }).message ||
                "Não foi possível gerar o código. Informe manualmente ou tente novamente.",
        );
    } finally {
      if (current === request.current) setPending(false);
    }
  }, [companyId, kind, propertyType]);
  useEffect(() => {
    if (generated.current && previousType.current !== propertyType) void generate();
    else setPending(false);
    previousType.current = propertyType;
    return () => {
      request.current++;
    };
  }, [generate]);
  return (
    <div className="space-y-2">
      <Label htmlFor={`registry-code-${kind}`}>
        {label || (kind === "contract" ? "Código do contrato" : "Código do imóvel")}
      </Label>
      <div className="flex items-center gap-2">
        <Input
          id={`registry-code-${kind}`}
          name="code"
          value={value}
          maxLength={kind === "contract" ? 60 : 160}
          placeholder={pending ? "Gerando código…" : "Gerado ao salvar ou use o botão"}
          onChange={(event) => {
            request.current++;
            generated.current = false;
            setPending(false);
            setError("");
            setValue(event.target.value);
          }}
        />
        <Button type="button" variant="outline" disabled={pending} onClick={() => void generate()}>
          {pending ? "Gerando…" : "Gerar código"}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function PropertyCodeField(props: Omit<Props, "kind">) {
  return <RegistryCodeField {...props} kind="property" />;
}
