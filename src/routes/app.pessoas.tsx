import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Archive, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentUser } from "@/hooks/use-current-user";
import { PageHeader } from "@/components/page-header";
import { PersonForm } from "@/components/person-form";
import { PersonBankAccounts } from "@/components/person-bank-accounts";
import { PersonPortalAccess } from "@/components/person-portal-access";
import { PrivateDocuments } from "@/components/private-documents";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  PERSON_ROLES,
  type Person,
  type personPayload,
  registryError,
} from "@/lib/people-property";

export const Route = createFileRoute("/app/pessoas")({ component: PeoplePage });
const PAGE_SIZE = 20;
function PeoplePage() {
  const { data: cu } = useCurrentUser();
  const cid = cu?.company?.id as string | undefined;
  const allowed =
    !!cu && (cu.isSuperAdmin || ["owner", "admin", "financeiro"].includes(cu.companyUser?.role));
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("");
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Person | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<Person | null>(null);
  const [details, setDetails] = useState<{ person: Person; tab: "banks" | "documents" | "portal" } | null>(
    null,
  );
  const [documentsBusy, setDocumentsBusy] = useState(false);
  const people = useQuery({
    queryKey: ["people", cid, search, kind, archived, page],
    enabled: !!cid && allowed,
    queryFn: async () => {
      let q = supabase
        .from("person")
        .select("*", { count: "exact" })
        .eq("company_id", cid!)
        .eq("archived", archived);
      if (kind) q = q.eq("kind", kind as "pf" | "pj");
      // Strip PostgREST syntax; compare formatted documents against normalized storage.
      const term = search
        .replace(/[^\p{L}\p{N}@+ ._-]/gu, "")
        .trim()
        .slice(0, 100)
        .replace(/[_%]/g, "");
      if (term) {
        const doc = term.replace(/[. /-]/g, "").toUpperCase();
        q = q.or(
          `name.ilike.%${term}%,email.ilike.%${term}%,email_2.ilike.%${term}%,email_3.ilike.%${term}%,email_4.ilike.%${term}%,phone.ilike.%${term}%,document.ilike.%${doc}%,representative.ilike.%${term}%`,
        );
      }
      const { data, error, count } = await q
        .order("name")
        .order("id")
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
      if (error) throw error;
      return { rows: data, count: count || 0 };
    },
  });
  const saved = () => {
    qc.invalidateQueries({ queryKey: ["people", cid] });
    qc.invalidateQueries({ queryKey: ["property-owners", cid] });
  };
  const save = useMutation({
    mutationFn: async (value: ReturnType<typeof personPayload>) => {
      const query = editing
        ? supabase.from("person").update(value).eq("id", editing.id).eq("company_id", cid!)
        : supabase.from("person").insert({ ...value, company_id: cid! });
      const { error } = await query.select("id").single();
      if (error) throw error;
    },
    onSuccess: () => {
      saved();
      setOpen(false);
      toast.success("Pessoa salva");
    },
    onError: (e) => toast.error(registryError(e)),
  });
  const archive = useMutation({
    mutationFn: async (person: Person) => {
      const { error } = await supabase
        .from("person")
        .update({ archived: !person.archived })
        .eq("id", person.id)
        .eq("company_id", cid!)
        .select("id")
        .single();
      if (error) throw error;
    },
    onSuccess: () => {
      saved();
      setArchiveTarget(null);
      setPage(0);
      toast.success("Cadastro atualizado");
    },
    onError: (e) => toast.error(registryError(e)),
  });
  if (!allowed) return <p>Seu perfil não tem acesso a este módulo.</p>;
  return (
    <div className="space-y-5">
      <PageHeader
        title="Pessoas"
        description="Proprietários, locatários e demais participantes da sua carteira."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            Nova pessoa
          </Button>
        }
      />
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          aria-label="Buscar pessoas"
          placeholder="Nome, CPF/CNPJ, email ou telefone"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
          className="sm:max-w-md"
        />
        <select
          aria-label="Tipo de pessoa"
          value={kind}
          onChange={(e) => {
            setKind(e.target.value);
            setPage(0);
          }}
          className="h-10 rounded-md border bg-background px-3 text-sm"
        >
          <option value="">Todos os tipos</option>
          <option value="pf">Pessoa física</option>
          <option value="pj">Pessoa jurídica</option>
        </select>
        <select
          aria-label="Situação do cadastro"
          value={String(archived)}
          onChange={(e) => {
            setArchived(e.target.value === "true");
            setPage(0);
          }}
          className="h-10 rounded-md border bg-background px-3 text-sm"
        >
          <option value="false">Ativas</option>
          <option value="true">Arquivadas</option>
        </select>
      </div>
      {people.isLoading ? (
        <p>Carregando pessoas…</p>
      ) : people.isError ? (
        <div role="alert" className="space-y-3">
          <p>{registryError(people.error)}</p>
          <Button variant="outline" onClick={() => people.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {people.data?.count || 0} pessoa(s) encontrada(s)
          </p>
          <div className="divide-y rounded-lg border bg-card">
            {!people.data?.rows.length ? (
              <p className="p-6 text-muted-foreground">
                Nenhuma pessoa encontrada. Cadastre uma pessoa ou ajuste os filtros.
              </p>
            ) : (
              people.data.rows.map((person) => (
                <article
                  key={person.id}
                  className="flex flex-col justify-between gap-4 p-4 sm:flex-row"
                >
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold break-words">{person.name}</h2>
                      <Badge variant="secondary">{person.kind.toUpperCase()}</Badge>
                    </div>
                    <p className="break-words text-sm text-muted-foreground">
                      {[person.document, person.email, person.phone].filter(Boolean).join(" · ") ||
                        "Sem contato informado"}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {person.roles.map((role) => (
                        <Badge key={role} variant="outline">
                          {PERSON_ROLES[role]}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    {(cu.isSuperAdmin||['owner','admin'].includes(cu.companyUser?.role))&&person.roles.some(role=>role==='proprietario'||role==='locador'||role==='locatario')&&<Button variant="outline" size="sm" onClick={()=>setDetails({person,tab:'portal'})}>Acesso aos portais</Button>}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDetails({ person, tab: "banks" })}
                    >
                      Contas
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDetails({ person, tab: "documents" })}
                    >
                      Documentos
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditing(person);
                        setOpen(true);
                      }}
                    >
                      <Pencil className="mr-1 h-3 w-3" />
                      Editar
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setArchiveTarget(person)}>
                      {person.archived ? (
                        <RotateCcw className="mr-1 h-3 w-3" />
                      ) : (
                        <Archive className="mr-1 h-3 w-3" />
                      )}
                      {person.archived ? "Reativar" : "Arquivar"}
                    </Button>
                  </div>
                </article>
              ))
            )}
          </div>
          <div className="flex items-center justify-end gap-3">
            <Button variant="outline" disabled={!page} onClick={() => setPage((p) => p - 1)}>
              Anterior
            </Button>
            <span className="text-sm">Página {page + 1}</span>
            <Button
              variant="outline"
              disabled={(page + 1) * PAGE_SIZE >= (people.data?.count || 0)}
              onClick={() => setPage((p) => p + 1)}
            >
              Próxima
            </Button>
          </div>
        </>
      )}
      <Dialog
        open={!!details}
        onOpenChange={(value) => {
          if (!value && !documentsBusy) setDetails(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {details?.tab === "portal" ? "Acesso aos portais" : details?.tab === "banks" ? "Contas bancárias" : "Documentos privados"}
            </DialogTitle>
            <DialogDescription>{details?.person.name}</DialogDescription>
          </DialogHeader>
          {details &&
            (details.tab === "banks" ? (
              <PersonBankAccounts key={details.person.id} person={details.person} />
            ) : details.tab === 'portal' ? (
              <PersonPortalAccess key={details.person.id} person={details.person} onBusyChange={setDocumentsBusy}/>
            ) : (
              <PrivateDocuments
                key={details.person.id}
                companyId={details.person.company_id}
                subject={{ person_id: details.person.id }}
                disabled={details.person.archived}
                onBusyChange={setDocumentsBusy}
              />
            ))}
        </DialogContent>
      </Dialog>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!save.isPending) setOpen(value);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar pessoa" : "Nova pessoa"}</DialogTitle>
            <DialogDescription>
              Dados privados da imobiliária. Uma pessoa pode ter vários papéis.
            </DialogDescription>
          </DialogHeader>
          <PersonForm
            key={editing?.id || "new"}
            person={editing}
            pending={save.isPending}
            onSave={(value) => save.mutate(value)}
          />
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!archiveTarget}
        onOpenChange={(value) => {
          if (!value && !archive.isPending) setArchiveTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {archiveTarget?.archived ? "Reativar cadastro?" : "Arquivar cadastro?"}
            </DialogTitle>
            <DialogDescription>
              {archiveTarget?.name}. Os vínculos existentes serão preservados. Pessoas arquivadas
              não poderão ser selecionadas para novos vínculos.
            </DialogDescription>
          </DialogHeader>
          <Button
            disabled={archive.isPending}
            onClick={() => archiveTarget && archive.mutate(archiveTarget)}
          >
            {archive.isPending ? "Salvando…" : "Confirmar"}
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
