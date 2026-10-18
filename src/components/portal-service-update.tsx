import { useState } from "react";
import { serviceUpdateMessage } from "@/lib/portal-service-update";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function PortalServiceUpdate({
  occurrenceId,
  disabled,
  hasDraft,
  onPrepare,
  owner = false,
}: {
  occurrenceId: string;
  disabled: boolean;
  hasDraft: boolean;
  onPrepare: (body: string) => void;
  owner?: boolean;
}) {
  const [kind, setKind] = useState(owner ? "availability" : "visit");
  const needsDate = kind === "visit" || kind === "availability";
  const [error, setError] = useState("");
  const id = "service-update-" + occurrenceId;
  return (
    <details className="rounded-lg border p-3">
      <summary className="cursor-pointer font-medium">
        {owner ? "Responder sobre o atendimento" : "Preparar atualização do serviço"}
      </summary>
      <p className="mt-3 text-sm text-muted-foreground">
        {owner
          ? "Informe sua disponibilidade ou o resultado que observou. Revise a mensagem abaixo e envie à imobiliária. A disponibilidade é uma sugestão e precisa ser combinada com a equipe; relatar a conferência não encerra o atendimento nem aceita orçamento."
          : "Prepare os dados combinados, revise a mensagem abaixo e envie ao proprietário. Esta mensagem não altera a situação da ocorrência nem registra aprovação financeira."}
      </p>
      <form
        className="mt-3 space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (disabled || hasDraft) return;
          const form = new FormData(event.currentTarget);
          try {
            const message = serviceUpdateMessage({
              kind,
              date: String(form.get("date") || ""),
              time: String(form.get("time") || ""),
              provider: String(form.get("provider") || ""),
              details: String(form.get("details") || ""),
            });
            onPrepare(message);
            setError("");
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Confira os dados da atualização.");
          }
        }}
      >
        <fieldset disabled={disabled || hasDraft} className="space-y-3">
          <Label htmlFor={id + "-kind"}>Tipo de atualização</Label>
          <select
            id={id + "-kind"}
            value={kind}
            onChange={(event) => {
              setKind(event.target.value);
              setError("");
            }}
            className="h-9 w-full rounded-md border bg-background px-3 text-sm"
          >
            {owner ? (
              <>
                <option value="availability">Sugerir disponibilidade para visita</option>
                <option value="unresolved">Problema ainda não resolvido</option>
                <option value="checked">Relatar conferência do serviço</option>
              </>
            ) : (
              <>
                <option value="visit">Visita combinada</option>
                <option value="progress">Andamento do serviço</option>
                <option value="completion">Conclusão informada</option>
              </>
            )}
          </select>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor={id + "-date"}>
                Data{" "}
                {kind === "availability"
                  ? "sugerida"
                  : kind === "visit"
                    ? "da visita"
                    : "do relato (opcional)"}
              </Label>
              <Input
                id={id + "-date"}
                name="date"
                type="date"
                min="1900-01-01"
                max="2199-12-31"
                required={needsDate}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={id + "-time"}>
                Horário de Fortaleza {!needsDate && "(opcional)"}
              </Label>
              <Input id={id + "-time"} name="time" type="time" required={needsDate} />
            </div>
          </div>
          <Label htmlFor={id + "-provider"}>Prestador {kind !== "visit" && "(opcional)"}</Label>
          <Input
            id={id + "-provider"}
            name="provider"
            required={kind === "visit"}
            minLength={kind === "visit" ? 2 : undefined}
            maxLength={200}
          />
          <Label htmlFor={id + "-details"}>
            {owner ? "Detalhes para a imobiliária" : "Detalhes e orientações para o proprietário"}
          </Label>
          <Textarea
            id={id + "-details"}
            name="details"
            required
            minLength={3}
            maxLength={4500}
            placeholder="Informe o serviço, orientações de acesso ou o resultado do atendimento."
          />
          <Button type="submit" variant="outline">
            Preparar mensagem para revisão
          </Button>
        </fieldset>
        {hasDraft && (
          <p className="text-sm">
            Já existe uma mensagem em edição. Envie ou limpe esse texto antes de preparar outra
            atualização.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
      </form>
    </details>
  );
}
