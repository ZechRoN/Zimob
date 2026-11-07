import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { useCurrentUser } from "@/hooks/use-current-user";
import { PageHeader } from "@/components/page-header";
import { PropertyCard } from "@/components/property-card";
import { PrivateDocuments } from "@/components/private-documents";
import {
  PropertyForm,
  type PropertyRow,
  type PropertySubmission,
} from "@/components/property-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { slugify } from "@/lib/format";
import { registryError } from "@/lib/people-property";
import { validatePropertyPhoto } from "@/lib/registry-code";

export const Route = createFileRoute("/app/imoveis")({ component: Imoveis });
function Imoveis() {
  const { data: cu } = useCurrentUser();
  const cid = cu?.company?.id as string | undefined;
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PropertyRow | null>(null);
  const [search, setSearch] = useState("");
  const [documentProperty, setDocumentProperty] = useState<PropertyRow | null>(null);
  const [documentsBusy, setDocumentsBusy] = useState(false);
  const canAccessDocuments =
    !!cu && (cu.isSuperAdmin || ["owner", "admin", "financeiro"].includes(cu.companyUser?.role));
  const canWrite =
    !!cu &&
    (cu.isSuperAdmin || ["owner", "admin", "corretor", "captador"].includes(cu.companyUser?.role));
  const canManageInternal =
    !!cu && (cu.isSuperAdmin || ["owner", "admin"].includes(cu.companyUser?.role));
  const q = useQuery({
    queryKey: ["imoveis", cid],
    enabled: !!cid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("property")
        .select("*")
        .eq("company_id", cid!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const save = useMutation({
    mutationFn: async (value: PropertySubmission) => {
      const payload = { ...value.property };
      if (value.photo) {
        validatePropertyPhoto(value.photo);
        const path = cid + "/" + crypto.randomUUID();
        const { error } = await supabase.storage.from("property-photos").upload(path, value.photo);
        if (error) throw error;
        payload.photos = [
          ...(editing?.photos || []),
          supabase.storage.from("property-photos").getPublicUrl(path).data.publicUrl,
        ];
      }
      if (!editing) payload.slug = slugify(String(payload.title));
      const { error } = await supabase.rpc("zimob_save_property", {
        input: {
          company_id: cid!,
          id: editing?.id || null,
          property: payload,
          ...(value.internal ? { internal: value.internal } : {}),
        } as Json,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Imóvel salvo");
      setOpen(false);
      qc.invalidateQueries({ queryKey: ["imoveis", cid] });
      qc.invalidateQueries({ queryKey: ["property-internal", cid] });
    },
    onError: (e) => toast.error(registryError(e)),
  });
  const term = search.toLocaleLowerCase("pt-BR");
  const rows =
    q.data?.filter((p) =>
      [p.title, p.code, p.city, p.neighborhood, JSON.stringify(p.address)]
        .join(" ")
        .toLocaleLowerCase("pt-BR")
        .includes(term),
    ) || [];
  return (
    <div className="space-y-5">
      <PageHeader
        title="Imóveis"
        description="Cadastro e informações para divulgação dos seus imóveis."
        actions={
          canWrite ? (
            <Button
              onClick={() => {
                setEditing(null);
                setOpen(true);
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Novo imóvel
            </Button>
          ) : undefined
        }
      />
      <Input
        aria-label="Buscar imóveis"
        placeholder="Buscar por título, código, endereço ou condomínio"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="max-w-lg"
      />
      {q.isLoading ? (
        <p>Carregando imóveis…</p>
      ) : q.isError ? (
        <div role="alert" className="space-y-3">
          <p>{registryError(q.error)}</p>
          <Button variant="outline" onClick={() => q.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">{rows.length} imóvel(is) encontrado(s)</p>
          {!rows.length && (
            <p className="rounded-lg border p-6 text-muted-foreground">
              Nenhum imóvel encontrado. Cadastre um imóvel ou ajuste a busca.
            </p>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {rows.map((p) => (
              <div key={p.id}>
                <PropertyCard property={p} />
                {canAccessDocuments && (
                  <Button
                    variant="outline"
                    className="mt-2 w-full"
                    onClick={() => setDocumentProperty(p)}
                  >
                    Documentos privados
                  </Button>
                )}
                {canWrite && (
                  <Button
                    variant="outline"
                    className="mt-2 w-full"
                    onClick={() => {
                      setEditing(p);
                      setOpen(true);
                    }}
                  >
                    Editar imóvel
                  </Button>
                )}
              </div>
            ))}
          </div>
        </>
      )}
      <Dialog
        open={!!documentProperty}
        onOpenChange={(value) => {
          if (!value && !documentsBusy) setDocumentProperty(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Documentos privados</DialogTitle>
            <DialogDescription>{documentProperty?.title}</DialogDescription>
          </DialogHeader>
          {documentProperty && cid && (
            <PrivateDocuments
              key={documentProperty.id}
              companyId={cid}
              subject={{ property_id: documentProperty.id }}
              onBusyChange={setDocumentsBusy}
            />
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!save.isPending) setOpen(value);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar imóvel" : "Novo imóvel"}</DialogTitle>
            <DialogDescription>
              Complete o cadastro. O endereço e as fotos existentes serão preservados.
            </DialogDescription>
          </DialogHeader>
          {cid && (
            <PropertyForm
              key={editing?.id || "new"}
              property={editing}
              companyId={cid}
              canManageInternal={canManageInternal}
              pending={save.isPending}
              onSave={(value) => save.mutate(value)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
