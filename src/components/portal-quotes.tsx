import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { registryError } from "@/lib/people-property";
import { rentalMoney } from "@/lib/rentals";
import { quoteAmountCents, QUOTE_STATUS } from "@/lib/portal-quotes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PortalQuoteFiles } from "@/components/portal-quote-files";

type Quote = {
  id: string;
  title: string;
  description: string;
  provider: string;
  amount_cents: number;
  valid_until: string;
  status: keyof typeof QUOTE_STATUS;
  created_at: string;
  decided_at: string | null;
  reason: string | null;
  expired: boolean;
  can_decide: boolean;
};
const date = (value: string) =>
  new Date(value).toLocaleString("pt-BR", { timeZone: "America/Fortaleza" });
export function PortalQuotes({
  occurrenceId,
  staff,
  disabled,
  onBusyChange,
}: {
  occurrenceId: string;
  staff: boolean;
  disabled: boolean;
  onBusyChange: (busy: boolean) => void;
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const mode = staff ? "staff" : "owner";
  const [page, setPage] = useState(0);
  const [comparisonIds, setComparisonIds] = useState<string[]>([]);
  const [draftId, setDraftId] = useState(() => crypto.randomUUID());
  const [formVersion, setFormVersion] = useState(0);
  const [decision, setDecision] = useState<{
    row: Quote;
    action: "accept" | "decline" | "withdraw";
  } | null>(null);
  const [notice, setNotice] = useState("");
  const [formError, setFormError] = useState("");
  const [filesQuote, setFilesQuote] = useState<Quote | null>(null);
  const [filesBusy, setFilesBusy] = useState(false);
  const [filesRevision, setFilesRevision] = useState<string | null>(null);
  const openFiles = (row: Quote) => {
    if (filesQuote?.id !== row.id) setFilesRevision(null);
    setFilesQuote(row);
  };
  const q = useQuery({
    queryKey: ["portal-quotes", user?.id, occurrenceId, mode, page],
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("zimob_portal_quote", {
        input: { occurrence_id: occurrenceId, mode, page },
      });
      if (error) throw error;
      const result = data as unknown as { count: number; can_publish: boolean; rows: Quote[] };
      if (!result || !Number.isSafeInteger(result.count) || !Array.isArray(result.rows))
        throw new Error("Não foi possível conferir os orçamentos.");
      return result;
    },
  });
  const save = useMutation({
    mutationFn: async (input: Json) => {
      const { error } = await supabase.rpc("zimob_portal_quote", { input });
      if (error) throw error;
    },
    onSuccess: (_data, input) => {
      setPage(0);
      setComparisonIds([]);
      setDecision(null);
      setNotice(
        "Orçamento registrado. A aprovação financeira continua sob conferência da imobiliária.",
      );
      if ((input as { action: string }).action === "publish") {
        setDraftId(crypto.randomUUID());
        setFormVersion((v) => v + 1);
      }
      qc.invalidateQueries({ queryKey: ["portal-quotes"] });
      qc.invalidateQueries({ queryKey: ["portal-conversation"] });
      qc.invalidateQueries({ queryKey: ["portal-inbox"] });
      qc.invalidateQueries({ queryKey: ["portal-quote-files"] });
    },
    onError: (error) => {
      if (registryError(error).includes("Comprovantes atualizados")) {
        qc.invalidateQueries({ queryKey: ["portal-quote-files"] });
      }
    },
  });
  useEffect(() => {
    onBusyChange(save.isPending || filesBusy);
    return () => onBusyChange(false);
  }, [save.isPending, filesBusy, onBusyChange]);
  useEffect(() => {
    setComparisonIds([]);
  }, [occurrenceId, user?.id, mode]);
  const locked = disabled || save.isPending || filesBusy;
  const comparisonRows = q.data?.rows.filter((row) => comparisonIds.includes(row.id)) ?? [];
  const changePage = (next: number) => {
    setComparisonIds([]);
    setPage(next);
  };
  return (
    <section className="space-y-3 border-t pt-4">
      <h3 className="font-semibold">Orçamentos de manutenção</h3>
      <p className="text-sm text-muted-foreground">
        Propostas com custo previsto para o proprietário. A decisão vale para o serviço e valor
        apresentados. Não realiza pagamento, não gera desconto no aluguel e não altera a aprovação
        interna do atendimento.
      </p>
      <Button
        variant="outline"
        size="sm"
        disabled={locked || q.isFetching}
        onClick={() => q.refetch()}
      >
        Atualizar orçamentos
      </Button>
      {q.isPending ? (
        <p>Carregando orçamentos...</p>
      ) : q.isError ? (
        <p role="alert">{registryError(q.error)}</p>
      ) : (
        <>
          <p className="text-sm">{q.data.count} propostas · mais recentes primeiro</p>
          {q.data.rows.length > 1 && (
            <p className="text-sm text-muted-foreground">
              Selecione até três propostas desta página para comparar as versões compartilhadas.
              Confira também os itens incluídos e a situação de cada proposta.
            </p>
          )}
          {comparisonRows.length > 0 && (
            <div className="rounded-lg border p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-medium">Comparar propostas ({comparisonRows.length}/3)</h4>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={locked}
                  onClick={() => setComparisonIds([])}
                >
                  Limpar comparação
                </Button>
              </div>
              {comparisonRows.length === 1 && (
                <p className="text-sm">Selecione mais uma proposta para comparar.</p>
              )}
              <div
                className="overflow-x-auto"
                tabIndex={0}
                role="region"
                aria-label="Comparação de orçamentos"
              >
                <table className="w-full text-sm">
                  <caption className="sr-only">Propostas selecionadas deste atendimento</caption>
                  <thead>
                    <tr>
                      <th scope="col" className="p-3 text-left min-w-32">
                        Informação
                      </th>
                      {comparisonRows.map((row) => (
                        <th
                          key={row.id}
                          scope="col"
                          className="p-3 text-left min-w-60 max-w-80 break-words"
                        >
                          {row.title}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { label: "Prestador", value: (row: Quote) => row.provider },
                      {
                        label: "Valor total",
                        value: (row: Quote) => rentalMoney(row.amount_cents / 100),
                      },
                      {
                        label: "Serviço e itens incluídos",
                        value: (row: Quote) => row.description,
                      },
                      {
                        label: "Validade",
                        value: (row: Quote) => row.valid_until.split("-").reverse().join("/"),
                      },
                      {
                        label: "Situação",
                        value: (row: Quote) =>
                          QUOTE_STATUS[row.status] +
                          (row.status === "pending" && row.expired ? " · Prazo expirado" : ""),
                      },
                      { label: "Compartilhado em", value: (row: Quote) => date(row.created_at) },
                      {
                        label: "Decisão registrada em",
                        value: (row: Quote) =>
                          row.decided_at ? date(row.decided_at) : "Sem decisão",
                      },
                      {
                        label: "Comentário da decisão",
                        value: (row: Quote) => row.reason || "Sem comentário",
                      },
                    ].map((field) => (
                      <tr key={field.label} className="border-t">
                        <th scope="row" className="p-3 text-left align-top font-medium">
                          {field.label}
                        </th>
                        {comparisonRows.map((row) => (
                          <td
                            key={row.id}
                            className="p-3 align-top whitespace-pre-wrap break-words max-w-80"
                          >
                            {field.value(row)}
                          </td>
                        ))}
                      </tr>
                    ))}
                    <tr className="border-t">
                      <th scope="row" className="p-3 text-left align-top font-medium">
                        Comprovantes
                      </th>
                      {comparisonRows.map((row) => (
                        <td key={row.id} className="p-3">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={locked}
                            onClick={() => {
                              openFiles(row);
                              setDecision(null);
                            }}
                          >
                            Ver comprovantes de {row.provider}
                          </Button>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-muted-foreground">
                O menor valor pode incluir serviços diferentes. Somente a proposta pendente e válida
                permite decisão; propostas anteriores permanecem como histórico.
              </p>
            </div>
          )}
          {q.data.rows.map((row) => (
            <article key={row.id} className="rounded-lg border p-3 space-y-2">
              {q.data.rows.length > 1 && (
                <label className="flex gap-2 items-start text-sm">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={comparisonIds.includes(row.id)}
                    disabled={
                      locked || (!comparisonIds.includes(row.id) && comparisonIds.length >= 3)
                    }
                    onChange={(event) =>
                      setComparisonIds((ids) =>
                        event.target.checked
                          ? [...ids, row.id].slice(0, 3)
                          : ids.filter((id) => id !== row.id),
                      )
                    }
                  />
                  Comparar proposta de {row.provider}
                </label>
              )}
              <p className="font-medium">
                {row.title} · {rentalMoney(row.amount_cents / 100)}
              </p>
              <p className="text-sm">
                {QUOTE_STATUS[row.status]}
                {row.status === "pending" && row.expired ? " · Prazo expirado" : ""}
              </p>
              <p className="text-sm">
                Prestador: {row.provider} · Validade:{" "}
                {row.valid_until.split("-").reverse().join("/")}
              </p>
              <p className="whitespace-pre-wrap break-words text-sm">{row.description}</p>
              <p className="text-xs text-muted-foreground">
                Compartilhado em {date(row.created_at)}
              </p>
              {row.reason && (
                <p className="whitespace-pre-wrap break-words text-sm">
                  Comentário: {row.reason} · {row.decided_at && date(row.decided_at)}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  disabled={locked}
                  onClick={() => {
                    openFiles(row);
                    setDecision(null);
                  }}
                >
                  Ver comprovantes
                </Button>
                {row.can_decide && (
                  <>
                    <Button
                      disabled={locked}
                      onClick={() => {
                        setDecision({ row, action: "accept" });
                        openFiles(row);
                        save.reset();
                        setNotice("");
                      }}
                    >
                      Aceitar orçamento
                    </Button>
                    <Button
                      variant="outline"
                      disabled={locked}
                      onClick={() => {
                        setDecision({ row, action: "decline" });
                        openFiles(row);
                        save.reset();
                        setNotice("");
                      }}
                    >
                      Recusar orçamento
                    </Button>
                  </>
                )}
                {staff && row.status === "pending" && (
                  <Button
                    variant="outline"
                    disabled={locked}
                    onClick={() => {
                      setDecision({ row, action: "withdraw" });
                      openFiles(row);
                      save.reset();
                      setNotice("");
                    }}
                  >
                    Retirar proposta
                  </Button>
                )}
              </div>
            </article>
          ))}
          {!q.data.count && (
            <p className="text-sm">Nenhum orçamento compartilhado neste atendimento.</p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              disabled={!page || locked || q.isFetching}
              onClick={() => changePage(page - 1)}
            >
              Mais recentes
            </Button>
            <span>Página {page + 1}</span>
            <Button
              variant="outline"
              disabled={(page + 1) * 10 >= q.data.count || locked || q.isFetching}
              onClick={() => changePage(page + 1)}
            >
              Mais antigas
            </Button>
          </div>
          {filesQuote && (
            <div className="space-y-2">
              <p className="font-medium">Proposta: {filesQuote.title}</p>
              <PortalQuoteFiles
                key={filesQuote.id}
                occurrenceId={occurrenceId}
                quoteId={filesQuote.id}
                staff={staff}
                disabled={disabled || save.isPending}
                onBusyChange={setFilesBusy}
                onSnapshot={setFilesRevision}
              />
              <Button
                variant="outline"
                disabled={locked}
                onClick={() => {
                  setFilesQuote(null);
                  setDecision(null);
                }}
              >
                Fechar comprovantes
              </Button>
            </div>
          )}
          {decision && (
            <form
              key={decision.row.id + decision.action + filesRevision}
              className="rounded-lg border p-3 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                setNotice("");
                save.mutate({
                  occurrence_id: occurrenceId,
                  mode,
                  id: decision.row.id,
                  action: decision.action,
                  reason: String(fd.get("reason") || "").trim(),
                  confirmed: fd.get("confirmed") === "on",
                  files_revision: filesRevision,
                });
              }}
            >
              <fieldset
                disabled={locked || (!staff && filesRevision === null)}
                className="space-y-3"
              >
                <p className="font-medium">
                  {decision.action === "accept"
                    ? "Confirmar aceitação"
                    : decision.action === "decline"
                      ? "Confirmar recusa"
                      : "Retirar orçamento"}
                  : {decision.row.title} · {rentalMoney(decision.row.amount_cents / 100)}
                </p>
                <Label htmlFor={"quote-reason-" + occurrenceId}>Comentário da decisão</Label>
                <Textarea
                  id={"quote-reason-" + occurrenceId}
                  name="reason"
                  required
                  minLength={3}
                  maxLength={2000}
                />
                <label className="flex gap-2 text-sm">
                  <input type="checkbox" name="confirmed" required className="mt-1" />
                  {decision.action === "accept"
                    ? "Conferi serviço, prestador, valor, validade e comprovantes vinculados e aceito este orçamento com custo previsto para mim, proprietário."
                    : decision.action === "decline"
                      ? "Conferi a proposta e confirmo minha recusa."
                      : "Confirmo a retirada desta proposta pendente do portal."}
                </label>
                <div className="flex gap-2">
                  <Button type="submit">
                    {save.isPending ? "Registrando..." : "Registrar decisão"}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setDecision(null)}>
                    Voltar
                  </Button>
                </div>
              </fieldset>
            </form>
          )}
          {staff && q.data.can_publish && !decision && (
            <form
              key={formVersion}
              className="rounded-lg border p-3 space-y-3"
              onChange={() => {
                setDraftId(crypto.randomUUID());
                setFormError("");
                save.reset();
              }}
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                setFormError("");
                setNotice("");
                try {
                  save.mutate({
                    occurrence_id: occurrenceId,
                    mode,
                    action: "publish",
                    id: draftId,
                    title: String(fd.get("title") || "").trim(),
                    description: String(fd.get("description") || "").trim(),
                    provider: String(fd.get("provider") || "").trim(),
                    amount_cents: quoteAmountCents(String(fd.get("amount") || "")),
                    valid_until: String(fd.get("valid_until") || ""),
                    confirmed: fd.get("confirmed") === "on",
                  });
                } catch (error) {
                  setFormError(
                    error instanceof Error ? error.message : "Confira o valor do orçamento.",
                  );
                }
              }}
            >
              <fieldset disabled={locked} className="space-y-3">
                <h4 className="font-medium">Compartilhar novo orçamento</h4>
                <p className="text-sm text-muted-foreground">
                  Retire a proposta pendente antes de publicar outra. Os dados enviados ficam
                  preservados; correções exigem uma nova proposta.
                </p>
                <Label htmlFor={"quote-title-" + occurrenceId}>Serviço</Label>
                <Input
                  id={"quote-title-" + occurrenceId}
                  name="title"
                  required
                  minLength={3}
                  maxLength={200}
                />
                <Label htmlFor={"quote-provider-" + occurrenceId}>
                  Nome do prestador ou empresa
                </Label>
                <Input
                  id={"quote-provider-" + occurrenceId}
                  name="provider"
                  required
                  minLength={2}
                  maxLength={200}
                />
                <Label htmlFor={"quote-description-" + occurrenceId}>
                  Serviço e itens incluídos
                </Label>
                <Textarea
                  id={"quote-description-" + occurrenceId}
                  name="description"
                  required
                  minLength={3}
                  maxLength={4000}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label htmlFor={"quote-amount-" + occurrenceId}>Valor total (R$)</Label>
                    <Input
                      id={"quote-amount-" + occurrenceId}
                      name="amount"
                      inputMode="decimal"
                      placeholder="350,00"
                      required
                      maxLength={10}
                    />
                  </div>
                  <div>
                    <Label htmlFor={"quote-valid-" + occurrenceId}>Válido até</Label>
                    <Input
                      id={"quote-valid-" + occurrenceId}
                      name="valid_until"
                      type="date"
                      required
                      max="2199-12-31"
                    />
                  </div>
                </div>
                <label className="flex gap-2 text-sm">
                  <input type="checkbox" name="confirmed" required className="mt-1" />
                  Conferi os dados e confirmo compartilhar esta proposta com os proprietários
                  liberados para este contrato.
                </label>
                <Button type="submit">
                  {save.isPending ? "Compartilhando..." : "Compartilhar orçamento no portal"}
                </Button>
              </fieldset>
            </form>
          )}
        </>
      )}
      {formError && <p role="alert">{formError}</p>}
      {save.isError && <p role="alert">{registryError(save.error)}</p>}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
