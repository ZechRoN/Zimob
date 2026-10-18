import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { registryError } from "@/lib/people-property";
import { rentalStatement } from "@/lib/rental-statement";
import type { RentalClosing } from "@/lib/rentals";
import { Button } from "@/components/ui/button";

export function RentalStatementDownload({ closing }: { closing: RentalClosing }) {
  const qc = useQueryClient();
  const download = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.from("rental_closing").select("*")
        .eq("company_id", closing.company_id).eq("contract_id", closing.contract_id).eq("id", closing.id).single();
      if (error) throw error;
      return data as unknown as RentalClosing;
    },
    onSuccess: (data) => {
      const file = rentalStatement(data);
      const url = URL.createObjectURL(new Blob([file.html], { type: "text/html;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url; link.download = file.filename; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
      toast.success(data.status === "cancelled" ? "Demonstrativo histórico cancelado preparado para download." : "Demonstrativo preparado para download.");
    },
    onError: (e) => toast.error(registryError(e)),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["rental-closing-ledger", closing.company_id] });
      qc.invalidateQueries({ queryKey: ["rental-closings", closing.company_id, closing.contract_id] });
    },
  });
  return <Button variant="outline" size="sm" disabled={download.isPending} onClick={() => download.mutate()}>{download.isPending ? "Conferindo demonstrativo…" : "Baixar demonstrativo"}</Button>;
}
