import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthLayout } from "@/components/auth-layout";
import { PortalConversation } from "@/components/portal-conversation";
import { PortalInbox } from "@/components/portal-inbox";
import { OwnerRequest } from "@/components/owner-request";
import { PortalProgress } from "@/components/portal-progress";
import { TenantConversation } from "@/components/tenant-conversation";
import { PortalStatements } from "@/components/portal-statements";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { registryError } from "@/lib/people-property";
import { rentalMoney } from "@/lib/rentals";
import { OCCURRENCE_PRIORITY } from "@/lib/rental-occurrences";

type PortalRow = {
  id: string;
  title: string;
  company: string;
  code: string | null;
  status: string;
  city?: string | null;
  neighborhood?: string | null;
  start_date?: string;
  end_date?: string;
  termination_date?: string | null;
  rent?: number;
  due_date?: string | null;
  priority?: keyof typeof OCCURRENCE_PRIORITY;
};
const tabs = {
  properties: "Meus imóveis",
  contracts: "Meus contratos",
  occurrences: "Ocorrências",
} as const;
const propertyStatus: Record<string, string> = {
  disponivel: "Disponível",
  reservado: "Reservado",
  alugado: "Alugado",
  vendido: "Vendido",
  inativo: "Inativo",
};
const date = (value?: string | null) =>
  value ? value.split("-").reverse().join("/") : "Não informado";
export function ClientPortal({ role = "landlord" }: { role?: "landlord" | "tenant" }) {
  const title = role === "tenant" ? "Portal do Locatário" : "Portal do Proprietário";
  const portalPath = role === "tenant" ? "/locatario" : "/proprietario";
  const [statements, setStatements] = useState(false);
  const { user, loading, signOut } = useAuth();
  const [signup, setSignup] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const [kind, setKind] = useState<keyof typeof tabs>("properties"),
    [page, setPage] = useState(0);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [request, setRequest] = useState<PortalRow | null>(null),
    [conversation, setConversation] = useState<{ id: string; title: string } | null>(null),
    [portalBusy, setPortalBusy] = useState(false);
  const q = useQuery({
    queryKey: [
      role === "tenant" ? "tenant-portal" : "owner-portal",
      user?.id,
      kind,
      page,
      search,
      filter,
    ],
    enabled: !!user && !statements,
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.rpc(
        role === "tenant" ? "zimob_tenant_portal" : "zimob_owner_portal",
        {
          input: { kind, page, search, filter },
        },
      );
      if (error) throw error;
      const result = data as unknown as { count: number; rows: PortalRow[]; has_access: boolean };
      if (
        !result ||
        !Number.isSafeInteger(result.count) ||
        result.count < 0 ||
        !Array.isArray(result.rows) ||
        typeof result.has_access !== "boolean"
      )
        throw new Error("Não foi possível conferir os dados do portal.");
      return result;
    },
  });
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const fd = new FormData(e.currentTarget);
    try {
      const email = String(fd.get("email")).trim(),
        password = String(fd.get("password"));
      const result = signup
        ? await supabase.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: window.location.origin + portalPath },
          })
        : await supabase.auth.signInWithPassword({ email, password });
      if (result.error) throw result.error;
      if (signup && !result.data.session)
        setMessage("Confirme seu email. Depois, peça à imobiliária para liberar seu acesso.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível acessar o portal.");
    } finally {
      setBusy(false);
    }
  }
  if (loading) return <p className="p-6">Carregando acesso…</p>;
  if (!user)
    return (
      <AuthLayout>
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="my-4 text-sm text-muted-foreground">
          Acompanhe seus imóveis, contratos e atendimentos. Use o email cadastrado na imobiliária; o
          acesso depende da liberação dela.
        </p>
        <form className="space-y-4" onSubmit={submit}>
          <div>
            <Label htmlFor="owner-email">Email</Label>
            <Input
              id="owner-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              disabled={busy}
            />
          </div>
          <div>
            <Label htmlFor="owner-password">Senha</Label>
            <Input
              id="owner-password"
              name="password"
              type="password"
              autoComplete={signup ? "new-password" : "current-password"}
              minLength={8}
              required
              disabled={busy}
            />
          </div>
          {error && <p role="alert">{error}</p>}
          {message && <p role="status">{message}</p>}
          <Button disabled={busy}>
            {busy ? "Aguarde…" : signup ? "Criar minha conta" : "Entrar no portal"}
          </Button>
        </form>
        <Button
          className="mt-3"
          variant="ghost"
          disabled={busy}
          onClick={() => {
            setSignup(!signup);
            setError("");
            setMessage("");
          }}
        >
          {signup ? "Já tenho uma conta" : "Criar minha conta"}
        </Button>
        <p className="mt-4 text-sm">
          <Link to={role === "tenant" ? "/locatario-recuperar" : "/proprietario-recuperar"}>
            Esqueci minha senha
          </Link>{" "}
          · <Link to="/entrar">Acesso da imobiliária</Link>
        </p>
      </AuthLayout>
    );
  return (
    <main className="mx-auto min-h-screen max-w-5xl space-y-6 p-5 sm:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{title}</h1>
          <p className="text-sm text-muted-foreground">{user.email}</p>
        </div>
        <div className="flex gap-2">
          {role === "landlord" && <PortalInbox />}
          <Button variant="outline" disabled={q.isFetching} onClick={() => q.refetch()}>
            Atualizar
          </Button>
          <Button variant="ghost" onClick={() => signOut()}>
            Sair
          </Button>
        </div>
      </header>
      <p className="text-sm text-muted-foreground">
        Informações liberadas pela imobiliária. O cadastro do imóvel e a situação contratual são
        apresentados separadamente.
      </p>
      <nav data-tour="portal-navigation" aria-label="Seções do portal" className="flex flex-wrap gap-2">
        {Object.entries(tabs).map(([key, label]) => (
          <Button
            key={key}
            variant={!statements && kind === key ? "default" : "outline"}
            aria-pressed={!statements && kind === key}
            onClick={() => {
              setKind(key as keyof typeof tabs);
              setStatements(false);
              setPage(0);
              setSearch("");
              setSearchDraft("");
              setFilter("all");
            }}
          >
            {label}
          </Button>
        ))}
        <Button
          variant={statements ? "default" : "outline"}
          aria-pressed={statements}
          onClick={() => setStatements(true)}
        >
          Meus demonstrativos
        </Button>
      </nav>
      {statements && <PortalStatements mode={role} />}
      <div hidden={statements} className="space-y-6">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            setSearch(searchDraft.trim());
            setPage(0);
          }}
        >
          <div className="min-w-0 flex-1 space-y-1">
            <Label htmlFor="owner-search">Buscar em {tabs[kind].toLowerCase()}</Label>
            <Input
              id="owner-search"
              value={searchDraft}
              maxLength={120}
              placeholder="Nome, código ou imobiliária"
              onChange={(event) => setSearchDraft(event.target.value)}
            />
          </div>
          {kind === "occurrences" && (
            <div className="space-y-1">
              <Label htmlFor="owner-occurrence-filter">Situação do atendimento</Label>
              <select
                id="owner-occurrence-filter"
                className="h-9 rounded-md border bg-background px-3 text-sm"
                value={filter}
                onChange={(event) => {
                  setFilter(event.target.value);
                  setPage(0);
                }}
              >
                <option value="all">Todos</option>
                <option value="open">Em aberto</option>
                <option value="completed">Concluídos</option>
                <option value="overdue">Retorno vencido</option>
              </select>
            </div>
          )}
          <Button type="submit" disabled={q.isFetching}>
            Buscar
          </Button>
          {(search || searchDraft || filter !== "all") && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setSearch("");
                setSearchDraft("");
                setFilter("all");
                setPage(0);
              }}
            >
              Limpar filtros
            </Button>
          )}
        </form>
        {search && (
          <p className="text-sm text-muted-foreground">
            Busca aplicada: “{search}” · inclui todas as páginas autorizadas.
          </p>
        )}
        {q.isPending ? (
          <p>Carregando informações…</p>
        ) : q.isError ? (
          <div role="alert">
            <p>{registryError(q.error)}</p>
            <Button variant="outline" onClick={() => q.refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : !q.data.has_access ? (
          <p className="rounded-xl border p-5">
            Seu acesso ainda não está liberado ou foi desativado. Entre em contato com a imobiliária
            e informe o email desta conta.
          </p>
        ) : (
          <>
            <p className="text-sm">
              {q.data.count} registro(s) · {tabs[kind]}
            </p>
            {!q.data.rows.length && (
              <p>
                {!q.data.count && (search || filter !== "all")
                  ? "Nenhum registro encontrado com esses filtros."
                  : "Nenhum registro nesta página."}
              </p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              {q.data.rows.map((row) => (
                <article key={row.id} className="space-y-2 rounded-xl border bg-card p-5">
                  <p className="text-xs text-muted-foreground">
                    {row.company} · {row.code || "Sem código"}
                  </p>
                  <h2 className="font-semibold break-words">{row.title}</h2>
                  {kind === "properties" ? (
                    <>
                      <p>{propertyStatus[row.status] || row.status}</p>
                      <p className="text-sm">
                        {[row.neighborhood, row.city].filter(Boolean).join(" · ")}
                      </p>
                    </>
                  ) : kind === "contracts" ? (
                    <>
                      <p>{row.status === "active" ? "Ativo" : "Encerrado"}</p>
                      <p className="text-sm">
                        Início: {date(row.start_date)} · Fim previsto: {date(row.end_date)}
                      </p>
                      {row.termination_date && (
                        <p className="text-sm">Encerramento: {date(row.termination_date)}</p>
                      )}
                      <p>
                        Aluguel contratual: {rentalMoney(row.rent!)}
                        <span className="block text-xs text-muted-foreground">
                          Valor do contrato; não comprova recebimento ou repasse.
                        </span>
                      </p>
                      {row.status === "active" && (
                        <Button variant="outline" onClick={() => setRequest(row)}>
                          Solicitar manutenção
                        </Button>
                      )}
                    </>
                  ) : (
                    <>
                      <PortalProgress status={row.status} dueDate={row.due_date} />
                      {row.priority && (
                        <p className="text-sm">Prioridade: {OCCURRENCE_PRIORITY[row.priority]}</p>
                      )}
                      <Button
                        variant="outline"
                        onClick={() => setConversation({ id: row.id, title: row.title })}
                      >
                        Abrir conversa
                      </Button>
                    </>
                  )}
                </article>
              ))}
            </div>
            <div className="flex items-center justify-end gap-3">
              <Button
                variant="outline"
                disabled={!page || q.isFetching}
                onClick={() => setPage(page - 1)}
              >
                Anterior
              </Button>
              <span>Página {page + 1}</span>
              <Button
                variant="outline"
                disabled={(page + 1) * 20 >= q.data.count || q.isFetching}
                onClick={() => setPage(page + 1)}
              >
                Próxima
              </Button>
            </div>
          </>
        )}
      </div>
      <Dialog
        open={!!request}
        onOpenChange={(open) => {
          if (!open && !portalBusy) setRequest(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Solicitar manutenção</DialogTitle>
            <DialogDescription>
              {request?.code} · {request?.title}
            </DialogDescription>
          </DialogHeader>
          {request && (
            <OwnerRequest
              key={request.id}
              contractId={request.id}
              role={role}
              onBusyChange={setPortalBusy}
              onCreated={(id, title) => {
                setRequest(null);
                setKind("occurrences");
                setPage(0);
                setSearch("");
                setSearchDraft("");
                setFilter("all");
                setConversation({ id, title });
              }}
            />
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!conversation}
        onOpenChange={(open) => {
          if (!open && !portalBusy) setConversation(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{conversation?.title}</DialogTitle>
            <DialogDescription>Conversa compartilhada com a imobiliária.</DialogDescription>
          </DialogHeader>
          {conversation &&
            (role === "tenant" ? (
              <TenantConversation
                key={conversation.id}
                occurrenceId={conversation.id}
                onBusyChange={setPortalBusy}
              />
            ) : (
              <PortalConversation
                key={conversation.id}
                occurrenceId={conversation.id}
                onBusyChange={setPortalBusy}
              />
            ))}
        </DialogContent>
      </Dialog>
      <p className="border-t pt-4 text-xs text-muted-foreground">
        Solicite manutenção em Meus contratos e acompanhe o atendimento em Ocorrências. Consulte os
        fechamentos e pagamentos registrados em Meus demonstrativos.
        {role === "landlord" &&
          " Anexos e orçamentos compartilhados estão disponíveis na conversa com a imobiliária."}
      </p>
    </main>
  );
}
