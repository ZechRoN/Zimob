import { useEffect, useRef, useState } from "react";
import { PropertyCodeField } from "@/components/registry-code-field";
import {
  createPostalCodeAutofill,
  fetchPostalAddress,
  validatePropertyPhoto,
  PROPERTY_PHOTO_TYPES,
} from "@/lib/registry-code";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { propertyPayload, registryError, type PropertyInternal } from "@/lib/people-property";
import type { Database } from "@/integrations/supabase/types";

export type PropertyRow = Database["public"]["Tables"]["property"]["Row"];
export type PropertySubmission = {
  property: ReturnType<typeof propertyPayload>;
  internal?: Partial<PropertyInternal>;
  photo: File | null;
};

export function PropertyForm({
  property,
  companyId,
  canManageInternal,
  pending,
  onSave,
}: {
  property: PropertyRow | null;
  companyId: string;
  canManageInternal: boolean;
  pending: boolean;
  onSave: (value: PropertySubmission) => void;
}) {
  const [error, setError] = useState("");
  const [propertyType, setPropertyType] = useState(property?.type || "apartamento");
  const [cepStatus, setCepStatus] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const [postal] = useState(() =>
    createPostalCodeAutofill({
      read: (name) =>
        (formRef.current?.elements.namedItem(name) as HTMLInputElement | null)?.value || "",
      write: (name, value) => {
        const field = formRef.current?.elements.namedItem(name) as HTMLInputElement | null;
        if (field) field.value = value;
      },
      fetchAddress: fetchPostalAddress,
      onStatus: setCepStatus,
    }),
  );
  useEffect(() => () => postal.cancel(), [postal]);
  const [ownerSearch, setOwnerSearch] = useState("");
  const [ownerChoice, setOwnerChoice] = useState<string | undefined>();
  const internal = useQuery({
    queryKey: ["property-internal", companyId, property?.id],
    enabled: canManageInternal && !!property,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("property_internal")
        .select("*")
        .eq("company_id", companyId)
        .eq("property_id", property!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const ownerId = ownerChoice ?? internal.data?.owner_person_id ?? "";
  const owners = useQuery({
    queryKey: ["property-owners", companyId, ownerSearch],
    enabled: canManageInternal,
    queryFn: async () => {
      let q = supabase
        .from("person")
        .select("id,name,archived")
        .eq("company_id", companyId)
        .eq("archived", false)
        .contains("roles", ["proprietario"]);
      const term = ownerSearch.replace(/[%_]/g, "").trim();
      if (term) q = q.ilike("name", `%${term}%`);
      const { data, error } = await q.order("name").limit(50);
      if (error) throw error;
      return data;
    },
  });
  const currentOwner = useQuery({
    queryKey: ["property-owner", companyId, ownerId],
    enabled: canManageInternal && !!ownerId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("person")
        .select("id,name,archived")
        .eq("company_id", companyId)
        .eq("id", ownerId)
        .single();
      if (error) throw error;
      return data;
    },
  });
  if (canManageInternal && property && internal.isPending)
    return <p>Carregando dados do imóvel…</p>;
  if (canManageInternal && internal.error)
    return (
      <div role="alert">
        <p>{registryError(internal.error)}</p>
        <Button variant="outline" onClick={() => internal.refetch()}>
          Tentar novamente
        </Button>
      </div>
    );
  const address = (
    property?.address && typeof property.address === "object" && !Array.isArray(property.address)
      ? property.address
      : {}
  ) as Record<string, unknown>;
  const field = (
    name: string,
    label: string,
    value: unknown,
    type = "text",
    required = false,
    maxLength = 160,
  ) => (
    <div key={name}>
      <Label htmlFor={"property-" + name}>
        {label}
        {required ? " *" : ""}
      </Label>
      <Input
        id={"property-" + name}
        name={name}
        defaultValue={String(value ?? "")}
        type={type}
        required={required}
        maxLength={maxLength}
        min={type === "number" ? 0 : undefined}
        step={
          type === "number"
            ? ["bedrooms", "suites", "bathrooms", "parking"].includes(name)
              ? "1"
              : "0.01"
            : undefined
        }
      />
    </div>
  );
  const select = (name: string, label: string, value: string, options: Record<string, string>) => (
    <div>
      <Label htmlFor={"property-" + name}>{label}</Label>
      <select
        id={"property-" + name}
        name={name}
        defaultValue={value}
        onChange={
          name === "type"
            ? (event) => setPropertyType(event.target.value as PropertyRow["type"])
            : undefined
        }
        className="h-10 w-full rounded-md border bg-background px-3 text-sm"
      >
        {Object.entries(options).map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
  return (
    <form
      ref={formRef}
      className="space-y-6"
      onChangeCapture={(event) => {
        const input = event.target;
        if (!(
          input instanceof HTMLInputElement ||
          input instanceof HTMLSelectElement ||
          input instanceof HTMLTextAreaElement
        ))
          return;
        if (input.name === "zip_code") void postal.lookup(input.value);
        else if (input.name) postal.markEdited(input.name);
      }}
      onSubmit={(e) => {
        e.preventDefault();
        setError("");
        const data = new FormData(e.currentTarget);
        try {
          const values = Object.fromEntries(
            [...data.entries()].filter(([, v]) => typeof v === "string"),
          ) as Record<string, string>;
          const file = data.get("photo") as File | null;
          if (file?.size) validatePropertyPhoto(file);
          const details: Record<string, string | null> = {};
          if (canManageInternal)
            for (const name of [
              "owner_person_id",
              "iptu_registration",
              "electricity_provider",
              "electricity_account",
              "water_provider",
              "water_account",
              "condo_administrator",
              "notes",
            ])
              details[name] = values[name]?.trim() || null;
          onSave({
            property: propertyPayload(values, property || {}),
            ...(canManageInternal ? { internal: details } : {}),
            photo: file?.size ? file : null,
          });
        } catch (e) {
          setError((e as Error).message);
        }
      }}
    >
      <fieldset disabled={pending} className="space-y-6">
        <section className="space-y-4">
          <h3 className="font-semibold">Informações do imóvel</h3>
          {field("title", "Título", property?.title, "text", true, 200)}
          <div className="grid gap-4 sm:grid-cols-2">
            <PropertyCodeField
              companyId={companyId}
              propertyType={propertyType}
              initialCode={property?.code}
            />
            {select("type", "Tipo", property?.type || "apartamento", {
              apartamento: "Apartamento",
              casa: "Casa",
              sala: "Sala",
              salao: "Salão",
              terreno: "Terreno",
              comercial: "Comercial",
              rural: "Rural",
            })}
            {select("transaction", "Finalidade", property?.transaction || "venda", {
              venda: "Venda",
              aluguel: "Aluguel",
              temporada: "Temporada",
            })}
            {select("status", "Situação", property?.status || "disponivel", {
              disponivel: "Disponível",
              reservado: "Reservado",
              vendido: "Vendido",
              alugado: "Alugado",
              inativo: "Inativo",
            })}
            {field("price", "Preço (R$)", property?.price, "number", true)}
            {field("condo_fee", "Condomínio informado (R$)", property?.condo_fee, "number")}
            {field("iptu", "IPTU informado (R$)", property?.iptu, "number")}
          </div>
          <p className="text-xs text-muted-foreground">
            IPTU e condomínio são valores cadastrais. Este formulário não cria cobranças
            recorrentes.
          </p>
        </section>
        <section className="space-y-4">
          <h3 className="font-semibold">Endereço e condomínio</h3>
          {cepStatus && (
            <p role="status" className="text-sm text-muted-foreground">
              {cepStatus}
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {field("zip_code", "CEP", property?.zip_code ?? address.zip_code, "text", false, 12)}
            {field("street", "Logradouro", address.street ?? address.logradouro)}
            {field("number", "Número", address.number ?? address.numero, "text", false, 30)}
            {field("complement", "Complemento", address.complement ?? address.complemento)}
            {field("neighborhood", "Bairro", property?.neighborhood ?? address.neighborhood)}
            {field("city", "Cidade", property?.city ?? address.city)}
            {field("state", "UF", property?.state ?? address.state, "text", false, 2)}
            {field("condominium", "Condomínio", address.condominium)}
          </div>
        </section>
        <section className="space-y-4">
          <h3 className="font-semibold">Características</h3>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {field("bedrooms", "Quartos", property?.bedrooms ?? 0, "number")}
            {field("suites", "Suítes", property?.suites ?? 0, "number")}
            {field("bathrooms", "Banheiros", property?.bathrooms ?? 0, "number")}
            {field("parking", "Vagas", property?.parking ?? 0, "number")}
            {field("area_useful", "Área útil (m²)", property?.area_useful, "number")}
            {field("area_total", "Área total (m²)", property?.area_total, "number")}
          </div>
          <div>
            <Label htmlFor="property-description">Descrição para divulgação</Label>
            <Textarea
              id="property-description"
              name="description"
              defaultValue={property?.description || ""}
            />
          </div>
          <div>
            <Label htmlFor="property-photo">Adicionar foto (até 15 MB)</Label>
            <Input
              id="property-photo"
              name="photo"
              type="file"
              accept={PROPERTY_PHOTO_TYPES.join(",")}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              {property?.photos?.length || 0} foto(s) existente(s) serão preservadas.
            </p>
          </div>
        </section>
        {canManageInternal && (
          <section className="space-y-4 border-t pt-5">
            <h3 className="font-semibold">Proprietário e informações internas</h3>
            <p className="text-sm text-muted-foreground">
              Estes dados não são publicados na vitrine.
            </p>
            {!!(property?.owner_name || property?.owner_email) && (
              <p className="text-sm">
                Cadastro anterior:{" "}
                {[property?.owner_name, property?.owner_email].filter(Boolean).join(" · ")}.
                Selecione uma pessoa para vincular o cadastro completo.
              </p>
            )}
            <div>
              <Label htmlFor="owner-search">Pesquisar proprietário cadastrado</Label>
              <Input
                id="owner-search"
                value={ownerSearch}
                onChange={(e) => setOwnerSearch(e.target.value)}
                placeholder="Nome do proprietário"
              />
            </div>
            {owners.isFetching && (
              <p className="text-sm" role="status">
                Buscando proprietários…
              </p>
            )}
            {(owners.error || currentOwner.error) && (
              <div role="alert" className="space-y-2">
                <p>{registryError((owners.error || currentOwner.error)!)}</p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    owners.refetch();
                    if (ownerId) currentOwner.refetch();
                  }}
                >
                  Tentar buscar novamente
                </Button>
              </div>
            )}
            <div>
              <Label htmlFor="property-owner">Proprietário</Label>
              <select
                id="property-owner"
                name="owner_person_id"
                value={ownerId}
                onChange={(e) => setOwnerChoice(e.target.value)}
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="">Sem vínculo</option>
                {ownerId && !owners.data?.some((p) => p.id === ownerId) && (
                  <option value={ownerId}>
                    {currentOwner.data?.name || "Proprietário vinculado"}
                    {currentOwner.data?.archived ? " (arquivado)" : ""}
                  </option>
                )}
                {owners.data?.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-muted-foreground">
                Até 50 resultados. Para adicionar alguém, use Pessoas e marque o papel Proprietário.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {field(
                "iptu_registration",
                "Inscrição/código do IPTU",
                internal.data?.iptu_registration,
                "text",
                false,
                100,
              )}
              {field(
                "electricity_provider",
                "Concessionária de energia",
                internal.data?.electricity_provider,
                "text",
                false,
                120,
              )}
              {field(
                "electricity_account",
                "Código da instalação de energia",
                internal.data?.electricity_account,
                "text",
                false,
                100,
              )}
              {field(
                "water_provider",
                "Concessionária de água",
                internal.data?.water_provider,
                "text",
                false,
                120,
              )}
              {field(
                "water_account",
                "Código da ligação de água",
                internal.data?.water_account,
                "text",
                false,
                100,
              )}
              {field(
                "condo_administrator",
                "Administradora do condomínio",
                internal.data?.condo_administrator,
              )}
            </div>
            <div>
              <Label htmlFor="property-notes">Observações internas</Label>
              <Textarea
                id="property-notes"
                name="notes"
                maxLength={4000}
                defaultValue={internal.data?.notes || ""}
              />
            </div>
          </section>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full">
          {pending ? "Salvando…" : "Salvar imóvel"}
        </Button>
      </fieldset>
    </form>
  );
}
