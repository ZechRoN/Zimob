import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, ArrowUpRight, Calendar } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { PublicPropertySpecs } from "@/components/public-property-specs";
import { brl } from "@/lib/format";

export function PublicPropertyPreview({
  property: p,
  slug,
  onClose,
}: {
  property: Record<string, any>;
  slug: string;
  onClose: () => void;
}) {
  const [photo, setPhoto] = useState(0);
  const photos: string[] = Array.isArray(p.photos) ? p.photos : [];
  const opener = useRef(
    typeof document !== "undefined" ? (document.activeElement as HTMLElement | null) : null,
  );
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          opener.current?.focus();
        }}
        className="public-showcase max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-4xl overflow-y-auto rounded-2xl border-slate-200 bg-white gap-0 p-0 text-slate-900 sm:rounded-2xl [&>button]:rounded-full [&>button]:bg-white [&>button]:p-2 [&>button]:text-slate-900 [&>button]:opacity-100 [&>button]:right-3 [&>button]:top-3 [&>button>svg]:h-5 [&>button>svg]:w-5"
      >
        <div className="relative aspect-[16/9] overflow-hidden rounded-t-2xl bg-slate-100">
          {photos[photo] ? (
            <img
              src={photos[photo]}
              alt={`${p.title} — foto ${photo + 1}`}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-slate-600">Sem foto</div>
          )}
          {photos.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Foto anterior"
                onClick={() => setPhoto((photo - 1 + photos.length) % photos.length)}
                className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-slate-950/75 text-white backdrop-blur-md"
              >
                <ChevronLeft />
              </button>
              <button
                type="button"
                aria-label="Próxima foto"
                onClick={() => setPhoto((photo + 1) % photos.length)}
                className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-slate-950/75 text-white backdrop-blur-md"
              >
                <ChevronRight />
              </button>
              <span className="absolute bottom-3 right-3 rounded-full bg-slate-950/75 px-3 py-1 text-xs text-white">
                {photo + 1} / {photos.length}
              </span>
            </>
          )}
        </div>
        <div className="space-y-5 p-5 sm:p-8">
          <DialogHeader className="text-left">
            <DialogTitle className="pr-4 text-2xl leading-tight text-slate-950">
              {p.title}
            </DialogTitle>
            <DialogDescription className="text-slate-600">
              {[p.neighborhood, p.city, p.state].filter(Boolean).join(" · ")}
              {p.code ? ` · Cód. ${p.code}` : ""}
            </DialogDescription>
          </DialogHeader>
          <PublicPropertySpecs property={p} />
          <div>
            <p className="text-3xl font-semibold text-slate-950">
              {brl(Number(p.price))}
              {p.transaction === "aluguel" && (
                <span className="ml-1 text-sm font-normal text-slate-600">/mês</span>
              )}
            </p>
            {p.condo_fee != null && (
              <p className="mt-1 text-sm text-slate-600">Condomínio: {brl(Number(p.condo_fee))}</p>
            )}
            <p className="mt-1 text-xs text-slate-500">
              Valor do imóvel sem condomínio ou outros encargos.
            </p>
          </div>
          {p.description && (
            <p className="line-clamp-5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {p.description}
            </p>
          )}
          <div className="flex flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row">
            <Link
              to="/imovel/$slug/$id"
              params={{ slug, id: p.id }}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-medium text-white hover:bg-slate-800"
            >
              Ver página completa <ArrowUpRight size={17} />
            </Link>
            <Link
              to="/agendar-visita/$slug/$id"
              params={{ slug, id: p.id }}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-900 hover:bg-slate-50"
            >
              <Calendar size={17} />
              Agendar visita
            </Link>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
