import { useEffect, useId, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { LOGO_ACCEPT, companyLogoPath, validateCompanyLogo } from "@/lib/company-logo";
import { CompanyIdentity } from "@/components/company-identity";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export function CompanyLogoUpload({
  company,
  onSaved,
}: {
  company: { id: string; name: string; logo_url?: string | null };
  onSaved: () => void;
}) {
  const inputId = useId();
  const [busy, setBusy] = useState(false);
  const [currentLogo, setCurrentLogo] = useState(company.logo_url || "");
  useEffect(() => {
    setCurrentLogo(company.logo_url || "");
  }, [company.id, company.logo_url]);
  const saveFile = async (file: File) => {
    setBusy(true);
    try {
      await validateCompanyLogo(file);
    } catch (error) {
      toast.error((error as Error).message);
      setBusy(false);
      return;
    }
    try {
      const newPath = companyLogoPath(company.id, file.type, crypto.randomUUID());
      const upload = await supabase.storage
        .from("logos")
        .upload(newPath, file, { upsert: false, contentType: file.type });
      if (upload.error) throw upload.error;
      const { data } = supabase.storage.from("logos").getPublicUrl(newPath);
      const saved = await supabase
        .from("company")
        .update({ logo_url: data.publicUrl })
        .eq("id", company.id)
        .select("id")
        .single();
      if (saved.error) throw saved.error;
      setCurrentLogo(data.publicUrl);
      onSaved();
      toast.success("Logo atualizada na vitrine");
    } catch {
      // A lost response can follow a committed update. Keep the uploaded image
      // so a successfully saved logo never points at a deleted object.
      toast.error("Não foi possível atualizar a logo. Tente novamente.");
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setBusy(true);
    try {
      const saved = await supabase
        .from("company")
        .update({ logo_url: null })
        .eq("id", company.id)
        .select("id")
        .single();
      if (saved.error) throw saved.error;
      setCurrentLogo("");
      onSaved();
      toast.success("Logo removida. O nome será exibido na vitrine.");
    } catch {
      toast.error("Não foi possível remover a logo. Tente novamente.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-dashed bg-muted/20 p-5 text-center">
        <CompanyIdentity
          key={currentLogo}
          name={company.name}
          logoUrl={currentLogo}
          large
          className="block text-xl font-semibold"
        />
      </div>
      <div>
        <Label htmlFor={inputId}>Enviar logo da imobiliária</Label>
        <Input
          id={inputId}
          type="file"
          accept={LOGO_ACCEPT}
          disabled={busy}
          aria-describedby={`${inputId}-help`}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void saveFile(file);
          }}
        />
      </div>
      <p id={`${inputId}-help`} className="text-xs leading-relaxed text-muted-foreground">
        PNG, WebP ou JPEG/JPG, até 5 MB. A logo substitui o nome no cabeçalho e no destaque da
        vitrine. A alteração é salva ao enviar.
      </p>
      {busy && (
        <p role="status" className="text-sm">
          Atualizando logo…
        </p>
      )}
      {currentLogo && (
        <Button type="button" variant="outline" disabled={busy} onClick={() => void remove()}>
          Remover logo e usar nome
        </Button>
      )}
    </div>
  );
}
