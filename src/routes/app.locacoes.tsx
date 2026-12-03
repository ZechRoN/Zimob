import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentUser } from "@/hooks/use-current-user";
import {
  type RentalContract,
  type RentalTerms,
  RENTAL_STATUS,
  rentalError,
  adminFeeLabel,
} from "@/lib/rentals";
import { registryError } from "@/lib/people-property";
import { rentalMoney as brl } from "@/lib/rentals";
import { RentalContractForm } from "@/components/rental-contract-form";
import { RentalRevisions } from "@/components/rental-revisions";
import { RegistryImport } from "@/components/registry-import";
import { RentalCharges } from "@/components/rental-charges";
import { PrivateDocuments } from "@/components/private-documents";
import { RentalPreview } from "@/components/rental-preview";
import { RentalParticipants } from "@/components/rental-participants";
import { RentalGuarantees } from "@/components/rental-guarantees";
import { RentalGuaranteeAgenda } from "@/components/rental-guarantee-agenda";
import type { RentalGuaranteeAlert } from "@/lib/rental-guarantees";
import { RentalOccurrences } from "@/components/rental-occurrences";
import { OccurrenceAgenda } from "@/components/occurrence-agenda";
import { RentalClosingLedger } from "@/components/rental-closing-ledger";
import { RentalPendingClosings } from "@/components/rental-pending-closings";
import { RentalDeadlines } from "@/components/rental-deadlines";
import type { RentalOccurrence } from "@/lib/rental-occurrences";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/app/locacoes")({
  validateSearch: (search: Record<string, unknown>): { occurrence_id?: string } => ({
    occurrence_id:
      typeof search.occurrence_id === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(search.occurrence_id)
        ? search.occurrence_id
        : undefined,
  }),
  component: Rentals,
});
function Rentals() {
  const { data: cu } = useCurrentUser();
  const cid = cu?.company?.id as string | undefined;
  const allowed =
    !!cu && (cu.isSuperAdmin || ["owner", "admin", "financeiro"].includes(cu.companyUser?.role));
  const qc = useQueryClient();
  const occurrenceId = Route.useSearch().occurrence_id;
  const openedOccurrence = useRef("");
  const linkedOccurrence = useQuery({
    queryKey: ["linked-occurrence", cid, occurrenceId],
    enabled: !!cid && allowed && !!occurrenceId,
    queryFn: async () => {
      const occurrence = await supabase
        .from("rental_occurrence")
        .select("*")
        .eq("company_id", cid!)
        .eq("id", occurrenceId!)
        .single();
      if (occurrence.error) throw occurrence.error;
      const contract = await supabase
        .from("rental_contract")
        .select("*")
        .eq("company_id", cid!)
        .eq("id", occurrence.data.contract_id)
        .single();
      if (contract.error) throw contract.error;
      return { occurrence: occurrence.data, contract: contract.data };
    },
    retry: false,
  });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);
  const [form, setForm] = useState<{ contract?: RentalContract } | null>(null);
  const [detail, setDetail] = useState<RentalContract | null>(null);
  const [section, setSection] = useState("contracts");
  const [initialOccurrence, setInitialOccurrence] = useState<RentalOccurrence | null>(null);
  const [transition, setTransition] = useState<RentalContract | null>(null);
  useEffect(() => {
    const key = `${cid}:${occurrenceId}`;
    if (!occurrenceId) {
      openedOccurrence.current = "";
      return;
    }
    if (openedOccurrence.current === key || !allowed) return;
    if (linkedOccurrence.data && linkedOccurrence.data.contract.company_id === cid) {
      openedOccurrence.current = key;
      setInitialOccurrence(linkedOccurrence.data.occurrence);
      setDetail(linkedOccurrence.data.contract);
    } else if (linkedOccurrence.error) {
      openedOccurrence.current = key;
      toast.error("Não foi possível abrir a ocorrência. Confira o acesso e tente novamente.");
    }
  }, [cid, occurrenceId, allowed, linkedOccurrence.data, linkedOccurrence.error]);
  const q = useQuery({
    queryKey: ["rentals", cid, search, status, page],
    enabled: !!cid && allowed,
    queryFn: async () => {
      let query = supabase
        .from("rental_contract")
        .select("*", { count: "exact" })
        .eq("company_id", cid!)
        .ilike("code", "%" + search.replace(/[%_]/g, "").slice(0, 60) + "%");
      if (status) query = query.eq("status", status as RentalContract["status"]);
      const { data, error, count } = await query
        .order("created_at", { ascending: false })
        .order("id")
        .range(page * 20, page * 20 + 19);
      if (error) throw error;
      return { rows: data, count: count || 0 };
    },
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["rentals", cid] });
    qc.invalidateQueries({ queryKey: ["rental-deadlines", cid] });
    qc.invalidateQueries({ queryKey: ["rental-guarantee-agenda", cid] });
    qc.invalidateQueries({ queryKey: ["rental-preview", cid] });
    qc.invalidateQueries({ queryKey: ["rental-pending-closings", cid] });
  };
  const openGuarantee = useMutation({
    mutationFn: async (row: RentalGuaranteeAlert) => {
      const { data, error } = await supabase
        .from("rental_contract")
        .select("*")
        .eq("company_id", cid!)
        .eq("id", row.contract_id)
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      if (data.company_id !== cid) return;
      setInitialOccurrence(null);
      setDetail(data);
    },
    onError: (e) => toast.error(registryError(e)),
  });
  const openOccurrence = useMutation({
    mutationFn: async (row: RentalOccurrence) => {
      const [contract, occurrence] = await Promise.all([
        supabase
          .from("rental_contract")
          .select("*")
          .eq("company_id", cid!)
          .eq("id", row.contract_id)
          .single(),
        supabase
          .from("rental_occurrence")
          .select("*")
          .eq("company_id", cid!)
          .eq("id", row.id)
          .single(),
      ]);
      if (contract.error) throw contract.error;
      if (occurrence.error) throw occurrence.error;
      return { contract: contract.data, occurrence: occurrence.data };
    },
    onSuccess: (data) => {
      if (data.contract.company_id !== cid) return;
      setInitialOccurrence(data.occurrence);
      setDetail(data.contract);
    },
    onError: (e) => toast.error(registryError(e)),
  });
  const save = useMutation({
    mutationFn: async (terms: RentalTerms) => {
      const request = form?.contract
        ? supabase
            .from("rental_contract")
            .update(terms)
            .eq("company_id", cid!)
            .eq("id", form.contract.id)
            .eq("status", "draft")
        : supabase.from("rental_contract").insert({ ...terms, company_id: cid! });
      const { data, error } = await request.select("*").single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      refresh();
      setForm(null);
      setDetail(data);
      toast.success("Rascunho salvo");
    },
    onError: (e) => toast.error(rentalError(e)),
  });
  const changeStatus = useMutation({
    mutationFn: async (date: string | null) => {
      if (!transition) throw new Error("Selecione um contrato.");
      const { data, error } = await supabase
        .from("rental_contract")
        .update({
          status: transition.status === "draft" ? "active" : "ended",
          termination_date: date,
        })
        .eq("company_id", cid!)
        .eq("id", transition.id)
        .eq("status", transition.status)
        .select("*")
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      refresh();
      setTransition(null);
      setDetail(data);
      toast.success("Situação atualizada");
    },
    onError: (e) => toast.error(rentalError(e)),
  });
  if (!allowed) return <p>Seu perfil não tem acesso a este módulo.</p>;
  return (
    <div className="space-y-5">
      <PageHeader
        title="Locações"
        description="Contratos, encargos e prévia mensal antes de cobrar."
        actions={
          <div className="flex flex-wrap gap-2">
            {cid && (cu?.isSuperAdmin || ["owner", "admin"].includes(cu?.companyUser?.role)) && (
              <RegistryImport companyId={cid} />
            )}
            <Button onClick={() => setForm({})}>Novo contrato</Button>
          </div>
        }
      />
      <div className="flex flex-wrap gap-2" aria-label="Visões de locações">
        <Button
          variant={section === "pending" ? "default" : "outline"}
          aria-pressed={section === "pending"}
          onClick={() => setSection("pending")}
        >
          Fechamentos pendentes
        </Button>
        <Button
          variant={section === "contracts" ? "default" : "outline"}
          aria-pressed={section === "contracts"}
          onClick={() => setSection("contracts")}
        >
          Contratos
        </Button>
        <Button
          variant={section === "occurrences" ? "default" : "outline"}
          aria-pressed={section === "occurrences"}
          onClick={() => setSection("occurrences")}
        >
          Central de ocorrências
        </Button>
        <Button
          variant={section === "transfers" ? "default" : "outline"}
          aria-pressed={section === "transfers"}
          onClick={() => setSection("transfers")}
        >
          Repasses aos proprietários
        </Button>
        <Button
          variant={section === "closings" ? "default" : "outline"}
          aria-pressed={section === "closings"}
          onClick={() => setSection("closings")}
        >
          Fechamentos mensais
        </Button>
        <Button
          variant={section === "deadlines" ? "default" : "outline"}
          aria-pressed={section === "deadlines"}
          onClick={() => setSection("deadlines")}
        >
          Vencimentos de contratos
        </Button>
        <Button
          variant={section === "guarantees" ? "default" : "outline"}
          aria-pressed={section === "guarantees"}
          onClick={() => setSection("guarantees")}
        >
          Validade das garantias
        </Button>
      </div>
      {section === "pending" && cid ? (
        <RentalPendingClosings key={cid} companyId={cid} />
      ) : section === "guarantees" && cid ? (
        <RentalGuaranteeAgenda
          key={cid}
          companyId={cid}
          opening={openGuarantee.isPending}
          onOpen={(row) => openGuarantee.mutate(row)}
        />
      ) : section === "deadlines" && cid ? (
        <RentalDeadlines
          key={cid}
          companyId={cid}
          onOpen={(row) => {
            setInitialOccurrence(null);
            setDetail(row);
          }}
        />
      ) : section === "transfers" && cid ? (
        <RentalClosingLedger key={`transfers-${cid}`} companyId={cid} transfers />
      ) : section === "closings" && cid ? (
        <RentalClosingLedger key={cid} companyId={cid} />
      ) : section === "occurrences" && cid ? (
        <OccurrenceAgenda
          key={cid}
          companyId={cid}
          opening={openOccurrence.isPending}
          onOpen={(row) => openOccurrence.mutate(row)}
        />
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              aria-label="Buscar contrato por código"
              placeholder="Buscar por código do contrato"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              className="sm:max-w-md"
            />
            <select
              aria-label="Situação do contrato"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(0);
              }}
              className="h-10 rounded-md border bg-background px-3 text-sm"
            >
              <option value="">Todas as situações</option>
              {Object.entries(RENTAL_STATUS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          {q.isPending ? (
            <p>Carregando contratos…</p>
          ) : q.isError ? (
            <div role="alert">
              <p>{registryError(q.error)}</p>
              <Button onClick={() => q.refetch()}>Tentar novamente</Button>
            </div>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">{q.data.count} contrato(s)</p>
              {!q.data.rows.length && (
                <p className="rounded-lg border p-5">Nenhum contrato encontrado.</p>
              )}
              {q.data.rows.map((row) => (
                <article
                  key={row.id}
                  className="flex flex-col justify-between gap-3 rounded-lg border bg-card p-4 sm:flex-row"
                >
                  <div className="min-w-0 space-y-1">
                    <h2 className="font-semibold break-words">
                      {row.code} <Badge variant="secondary">{RENTAL_STATUS[row.status]}</Badge>
                    </h2>
                    <p className="text-sm">
                      Aluguel de origem {brl(row.rent)} · Administração de origem{" "}
                      {adminFeeLabel(row)}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {row.start_date.split("-").reverse().join("/")} a{" "}
                      {(row.termination_date || row.end_date).split("-").reverse().join("/")}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setInitialOccurrence(null);
                      setDetail(row);
                    }}
                  >
                    Abrir contrato
                  </Button>
                </article>
              ))}
              <div className="flex items-center justify-end gap-2">
                <Button variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>
                  Anterior
                </Button>
                <span>{page + 1}</span>
                <Button
                  variant="outline"
                  disabled={(page + 1) * 20 >= q.data.count}
                  onClick={() => setPage(page + 1)}
                >
                  Próxima
                </Button>
              </div>
            </>
          )}
        </>
      )}
      <Dialog
        open={!!form}
        onOpenChange={(open) => {
          if (!open && !save.isPending) setForm(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{form?.contract ? "Editar rascunho" : "Novo contrato"}</DialogTitle>
            <DialogDescription>
              Escolha as condições acordadas e confira a prévia antes de ativar.
            </DialogDescription>
          </DialogHeader>
          {form && cid && (
            <RentalContractForm
              key={form.contract?.id || "new"}
              companyId={cid}
              contract={form.contract}
              pending={save.isPending}
              onSave={(terms) => save.mutate(terms)}
            />
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!detail && detail.company_id === cid}
        onOpenChange={(open) => {
          if (!open) setDetail(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Contrato {detail?.code}</DialogTitle>
            <DialogDescription>
              Termos e simulação de valores. Consulte os encargos antes de qualquer cobrança.
            </DialogDescription>
          </DialogHeader>
          {detail && detail.company_id === cid && (
            <div className="space-y-6">
              <p className="text-sm">
                {RENTAL_STATUS[detail.status]} ·{" "}
                {detail.proration === "actual_days"
                  ? "Aluguel por dias reais"
                  : "Aluguel integral por mês"}{" "}
                · Vencimento de origem: dia {detail.due_day}{" "}
                {detail.due_month_offset ? "do mês seguinte" : "da competência"}.
              </p>
              {detail.notes && <p className="whitespace-pre-wrap text-sm">{detail.notes}</p>}
              <div className="flex flex-wrap gap-2">
                {detail.status === "draft" && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setForm({ contract: detail });
                      setDetail(null);
                    }}
                  >
                    Editar rascunho
                  </Button>
                )}
                {detail.status !== "ended" && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setTransition(detail);
                      setDetail(null);
                    }}
                  >
                    {detail.status === "draft" ? "Ativar contrato" : "Encerrar contrato"}
                  </Button>
                )}
              </div>
              <RentalParticipants contract={detail} />
              <RentalRevisions
                key={"revisions-" + detail.id}
                contract={detail}
                onSaved={(saved) => {
                  setDetail(saved);
                  refresh();
                }}
              />
              <RentalGuarantees key={"guarantees-" + detail.id} contract={detail} />
              <RentalOccurrences
                key={"occurrences-" + detail.id}
                contract={detail}
                initialOccurrence={initialOccurrence}
              />
              <RentalPreview key={"preview-" + detail.id} contract={detail} />
              <RentalCharges key={"charges-" + detail.id} contract={detail} />
              <section className="space-y-3">
                <h3 className="font-semibold">Documentos do contrato</h3>
                <p className="text-sm text-muted-foreground">
                  Organize contrato assinado, vistorias e aditivos. Anexar um arquivo não altera os
                  termos ou o cálculo da locação.
                </p>
                <PrivateDocuments
                  key={"documents-" + detail.id}
                  companyId={detail.company_id}
                  subject={{ contract_id: detail.id }}
                />
              </section>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!transition}
        onOpenChange={(open) => {
          if (!open && !changeStatus.isPending) setTransition(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {transition?.status === "draft" ? "Ativar contrato?" : "Encerrar contrato?"}
            </DialogTitle>
            <DialogDescription>
              {transition?.code}.{" "}
              {transition?.status === "draft"
                ? "A ativação preserva os termos de origem. Alterações posteriores usam reajustes, aditivos ou renovação com histórico por competência. Confira o cadastro e a prévia."
                : "A data informada será o último dia incluído no cálculo. Esta operação não apaga o histórico e não pode ser desfeita nesta etapa."}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              changeStatus.mutate(transition?.status === "draft" ? null : String(data.get("date")));
            }}
            className="space-y-3"
          >
            {transition?.status === "active" && (
              <div>
                <Label htmlFor="termination-date">Último dia da locação</Label>
                <Input
                  id="termination-date"
                  name="date"
                  type="date"
                  required
                  min={transition.start_date}
                  max={transition.end_date}
                />
              </div>
            )}
            <Button disabled={changeStatus.isPending} type="submit">
              {changeStatus.isPending ? "Salvando…" : "Confirmar"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
