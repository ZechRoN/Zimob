import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { registryError } from "@/lib/people-property";
import { OCCURRENCE_CATEGORY, OCCURRENCE_PRIORITY } from "@/lib/rental-occurrences";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Json } from "@/integrations/supabase/types";
export function OwnerRequest({
  contractId,
  onCreated,
  onBusyChange,
  role = 'landlord',
}: {
  contractId: string;
  onCreated: (id: string, title: string) => void;
  onBusyChange: (busy: boolean) => void;
  role?: 'landlord'|'tenant';
}) {
  const qc = useQueryClient();
  const [id, setId] = useState(() => crypto.randomUUID());
  const save = useMutation({
    mutationFn: async (input: Record<string, Json>) => {
      const { data, error } = await supabase.rpc(role==='tenant'?"zimob_tenant_request":"zimob_owner_request", { input });
      if (error) throw error;
      const result = data as { id?: string };
      if (!result?.id) throw new Error("Não foi possível conferir a solicitação.");
      return { id: result.id, title: String(input.title) };
    },
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ["owner-portal"] });
      qc.invalidateQueries({ queryKey: ["tenant-portal"] });
      qc.invalidateQueries({ queryKey: ["rental-occurrences"] });
      onCreated(result.id, result.title);
    },
  });
  useEffect(() => {
    onBusyChange(save.isPending);
    return () => onBusyChange(false);
  }, [save.isPending, onBusyChange]);
  return (
    <form
      className="space-y-4"
      onChange={() => {
        setId(crypto.randomUUID());
        save.reset();
      }}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        save.mutate({
          id,
          contract_id: contractId,
          title: String(fd.get("title")).trim(),
          description: String(fd.get("description")).trim(),
          category: String(fd.get("category")),
          priority: String(fd.get("priority")),
        });
      }}
    >
      <p className="text-sm">
        A imobiliária receberá o problema para analisar. Esta solicitação não define quem paga, não
        aprova orçamento e não gera desconto no aluguel.
      </p>
      <fieldset disabled={save.isPending} className="space-y-4">
        <div>
          <Label htmlFor="owner-request-title">Título do problema</Label>
          <Input
            id="owner-request-title"
            name="title"
            required
            minLength={3}
            maxLength={200}
            placeholder="Ex.: torneira vazando na cozinha"
          />
        </div>
        <div>
          <Label htmlFor="owner-request-description">Descreva o problema</Label>
          <Textarea
            id="owner-request-description"
            name="description"
            required
            minLength={3}
            maxLength={5000}
          />
        </div>
        {[
          ["category", "Tipo do problema", OCCURRENCE_CATEGORY],
          ["priority", "Urgência", OCCURRENCE_PRIORITY],
        ].map(([name, label, options]) => (
          <div key={String(name)}>
            <Label htmlFor={"owner-request-" + name}>{String(label)}</Label>
            <select
              id={"owner-request-" + name}
              name={String(name)}
              defaultValue={name === "priority" ? "normal" : "hydraulic"}
              required
              className="h-10 w-full rounded-md border bg-background px-3"
            >
              {Object.entries(options).map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </select>
          </div>
        ))}
        {save.isError && <p role="alert">{registryError(save.error)}</p>}
        <Button>{save.isPending ? "Enviando…" : "Enviar solicitação de manutenção"}</Button>
      </fieldset>
    </form>
  );
}
