import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { RentalContract } from "@/lib/rentals";
import { registryError } from "@/lib/people-property";
import { rentalMoney as brl, adminFeeLabel } from "@/lib/rentals";

export function RentalParticipants({ contract }: { contract: RentalContract }) {
  const q = useQuery({
    queryKey: [
      "rental-participants",
      contract.company_id,
      contract.property_id,
      contract.landlord_id,
      contract.tenant_id,
    ],
    queryFn: async () => {
      const [property, people] = await Promise.all([
        supabase
          .from("property")
          .select("title")
          .eq("company_id", contract.company_id)
          .eq("id", contract.property_id)
          .single(),
        supabase
          .from("person")
          .select("id,name")
          .eq("company_id", contract.company_id)
          .in("id", [contract.landlord_id, contract.tenant_id]),
      ]);
      if (property.error) throw property.error;
      if (people.error) throw people.error;
      return {
        property: property.data.title,
        landlord: people.data.find((p) => p.id === contract.landlord_id)?.name,
        tenant: people.data.find((p) => p.id === contract.tenant_id)?.name,
      };
    },
  });
  return (
    <div className="space-y-1 rounded-lg border p-3 text-sm break-words">
      {q.isPending ? (
        <p>Carregando participantes…</p>
      ) : q.isError ? (
        <p role="alert">{registryError(q.error)}</p>
      ) : (
        <>
          <p>
            <strong>Imóvel:</strong> {q.data.property}
          </p>
          <p>
            <strong>Locador:</strong> {q.data.landlord}
          </p>
          <p>
            <strong>Locatário:</strong> {q.data.tenant}
          </p>
        </>
      )}
      <p>
        <strong>Período:</strong> {contract.start_date.split("-").reverse().join("/")} a{" "}
        {contract.end_date.split("-").reverse().join("/")}
      </p>
      {contract.termination_date && (
        <p>
          <strong>Último dia após encerramento:</strong>{" "}
          {contract.termination_date.split("-").reverse().join("/")}
        </p>
      )}
      <p>
        <strong>Aluguel:</strong> {brl(contract.rent)} · <strong>Administração:</strong>{" "}
        {adminFeeLabel(contract)}
      </p>
    </div>
  );
}
