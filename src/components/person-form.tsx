import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PERSON_ROLES, type Person, personPayload } from "@/lib/people-property";

export function PersonForm({
  person,
  pending,
  onSave,
}: {
  person: Person | null;
  pending: boolean;
  onSave: (value: ReturnType<typeof personPayload>) => void;
}) {
  const [kind, setKind] = useState(person?.kind || "pf");
  const [error, setError] = useState("");
  const field = (name: keyof Person, label: string, type = "text", maxLength = 160) => (
    <div key={name}>
      <Label htmlFor={"person-" + name}>{label}</Label>
      <Input
        id={"person-" + name}
        name={name}
        type={type}
        required={name === "email"}
        maxLength={maxLength}
        defaultValue={String(person?.[name] || "")}
      />
    </div>
  );
  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        setError("");
        const data = new FormData(event.currentTarget);
        try {
          onSave(
            personPayload(
              Object.fromEntries(data) as Record<string, string>,
              data.getAll("roles").map(String),
            ),
          );
        } catch (e) {
          setError((e as Error).message);
        }
      }}
    >
      <fieldset disabled={pending} className="space-y-5">
        <div>
          <Label htmlFor="person-kind">Tipo de pessoa</Label>
          <select
            id="person-kind"
            name="kind"
            value={kind}
            onChange={(e) => setKind(e.target.value as "pf" | "pj")}
            className="h-10 w-full rounded-md border bg-background px-3 text-sm"
          >
            <option value="pf">Pessoa física</option>
            <option value="pj">Pessoa jurídica</option>
          </select>
        </div>
        <div>
          <Label htmlFor="person-name">{kind === "pf" ? "Nome completo" : "Razão social"} *</Label>
          <Input
            id="person-name"
            name="name"
            required
            minLength={2}
            maxLength={160}
            defaultValue={person?.name || ""}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("document", kind === "pf" ? "CPF (opcional)" : "CNPJ (opcional)", "text", 20)}
          {field("email", "E-mail principal *", "email", 200)}
          {field("email_2", "E-mail 2", "email", 200)}
          {field("email_3", "E-mail 3", "email", 200)}
          {field("email_4", "E-mail 4", "email", 200)}
          {field("phone", "Telefone", "tel", 40)}
          {kind === "pf" ? (
            <>
              {field("rg", "RG", "text", 40)}
              {field("birth_date", "Data de nascimento", "date")}
              {field("nationality", "Nacionalidade", "text", 80)}
              {field("marital_status", "Estado civil", "text", 60)}
              {field("profession", "Profissão", "text", 120)}
            </>
          ) : (
            field("representative", "Representante", "text", 160)
          )}
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Papéis nesta imobiliária *</legend>
          <div className="grid grid-cols-2 gap-3">
            {Object.entries(PERSON_ROLES).map(([value, label]) => (
              <label key={value} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="roles"
                  value={value}
                  defaultChecked={person?.roles.includes(value as keyof typeof PERSON_ROLES)}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <Label htmlFor="person-notes">Observações internas</Label>
          <Textarea
            id="person-notes"
            name="notes"
            maxLength={4000}
            defaultValue={person?.notes || ""}
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full">
          {pending ? "Salvando…" : "Salvar pessoa"}
        </Button>
      </fieldset>
    </form>
  );
}
