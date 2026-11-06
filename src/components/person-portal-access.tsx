import { useCallback, useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { type Person, registryError } from "@/lib/people-property";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
export function PersonPortalAccess({
  person,
  onBusyChange,
}: {
  person: Person;
  onBusyChange: (busy: boolean) => void;
}) {
  const owner = person.roles.some((role) => role === "proprietario" || role === "locador");
  const tenant = person.roles.includes("locatario");
  const [role, setRole] = useState<"landlord" | "tenant">(owner ? "landlord" : "tenant");
  const [busy, setBusy] = useState(false);
  const handleBusy = useCallback(
    (value: boolean) => {
      setBusy(value);
      onBusyChange(value);
    },
    [onBusyChange],
  );
  return (
    <div className="space-y-4">
      {owner && tenant && (
        <div className="flex gap-2">
          <Button
            variant={role === "landlord" ? "default" : "outline"}
            disabled={busy}
            onClick={() => setRole("landlord")}
          >
            Proprietário
          </Button>
          <Button
            variant={role === "tenant" ? "default" : "outline"}
            disabled={busy}
            onClick={() => setRole("tenant")}
          >
            Locatário
          </Button>
        </div>
      )}
      <PortalAccessFields
        key={person.id + role}
        person={person}
        role={role}
        onBusyChange={handleBusy}
      />
    </div>
  );
}
function PortalAccessFields({
  person,
  role,
  onBusyChange,
}: {
  person: Person;
  role: "landlord" | "tenant";
  onBusyChange: (busy: boolean) => void;
}) {
  const [confirmed, setConfirmed] = useState(false);
  const [statements, setStatements] = useState(false);
  const q = useQuery({
    queryKey: ["person-portal-access", person.company_id, person.id, role],
    queryFn: async () => {
      const { data, error } = await supabase.rpc(
        role === "tenant" ? "zimob_tenant_portal_access" : "zimob_owner_portal_access",
        { input: { person_id: person.id, action: "status" } },
      );
      if (error) throw error;
      return data as { enabled: boolean; statements_enabled: boolean; updated_at: string } | null;
    },
  });
  useEffect(() => {
    setStatements(!!q.data?.statements_enabled);
  }, [q.data]);
  const save = useMutation({
    mutationFn: async (action: "grant" | "revoke") => {
      const { error } = await supabase.rpc(
        role === "tenant" ? "zimob_tenant_portal_access" : "zimob_owner_portal_access",
        {
          input: {
            person_id: person.id,
            action,
            email: person.email,
            statements_enabled: statements,
          },
        },
      );
      if (error) throw error;
    },
    onSuccess: () => {
      setConfirmed(false);
      q.refetch();
      toast.success("Acesso do portal atualizado");
    },
    onError: (e) => toast.error(registryError(e)),
  });
  useEffect(() => {
    onBusyChange(save.isPending);
    return () => onBusyChange(false);
  }, [save.isPending, onBusyChange]);
  return (
    <section className="space-y-4">
      <p className="text-sm">
        A pessoa deve criar e confirmar uma conta em{" "}
        <a
          className="text-primary underline"
          href={role === "tenant" ? "/locatario" : "/proprietario"}
          target="_blank"
          rel="noreferrer"
        >
          {role === "tenant" ? "Portal do Locatário" : "Portal do Proprietário"}
        </a>
        , usando o email cadastrado abaixo. A liberação permite consultar os contratos em que esta
        pessoa é {role === "tenant" ? "locatário" : "locador"}, os imóveis vinculados, os
        atendimentos compartilhados. Demonstrativos e pagamentos dependem da autorização
        específica abaixo.
      </p>
      <p className="rounded-lg border p-3">Email cadastrado: {person.email || "Não informado"}</p>
      {q.isPending ? (
        <p>Conferindo acesso…</p>
      ) : q.isError ? (
        <div role="alert">
          <p>{registryError(q.error)}</p>
          <Button variant="outline" onClick={() => q.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <>
          <p>Situação: {q.data?.enabled ? "Acesso liberado" : "Sem acesso liberado"}</p>
          <label className="flex items-start gap-2 rounded-lg border p-3 text-sm">
            <input
              type="checkbox"
              checked={statements}
              disabled={save.isPending || q.isFetching}
              onChange={(e) => setStatements(e.target.checked)}
            />
            <span>
              Permitir consulta dos demonstrativos e pagamentos deste vínculo no portal. A alteração
              será salva ao clicar em Liberar / atualizar acesso.
            </span>
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={confirmed}
              disabled={save.isPending}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            <span>
              Conferi a identidade da pessoa e o email. Autorizo liberar ou revogar o acesso desta
              conta aos dados vinculados.
            </span>
          </label>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={
                !confirmed || !person.email || person.archived || save.isPending || q.isFetching
              }
              onClick={() => save.mutate("grant")}
            >
              Liberar / atualizar acesso
            </Button>
            <Button
              variant="outline"
              disabled={!confirmed || !q.data?.enabled || save.isPending || q.isFetching}
              onClick={() => save.mutate("revoke")}
            >
              Revogar acesso
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Não envia convite automaticamente. Comentários internos, conversas de outros
            destinatários, contas bancárias e documentos privados não são liberados.
          </p>
        </>
      )}
    </section>
  );
}
