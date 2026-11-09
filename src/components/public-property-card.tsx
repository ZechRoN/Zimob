import type { MouseEvent } from "react";
import { PublicPropertySpecs } from "@/components/public-property-specs";
import { showcasePrice, type ShowcaseFilters } from "@/lib/showcase-filters";
import { brl } from "@/lib/format";

export function PublicPropertyCard({
  property: p,
  slug,
  priceMode,
  onOpen,
}: {
  property: Record<string, any>;
  slug: string;
  priceMode: ShowcaseFilters["priceMode"];
  onOpen: (property: Record<string, any>) => void;
}) {
  const price = showcasePrice(p, priceMode);
  const open = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    onOpen(p);
  };
  return (
    <a
      href={`/imovel/${encodeURIComponent(slug)}/${encodeURIComponent(p.id)}`}
      onClick={open}
      aria-haspopup="dialog"
      aria-label={`Ver detalhes de ${p.title}`}
      className="group block rounded-t-2xl border border-slate-200 bg-white text-slate-900 shadow-sm transition-shadow hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-slate-700"
    >
      <div className="relative aspect-[4/3] overflow-hidden rounded-t-2xl bg-slate-200">
        {p.photos?.[0] ? (
          <img
            src={p.photos[0]}
            alt={p.title}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-slate-600">
            Sem foto
          </div>
        )}
        <span className="absolute left-4 top-4 rounded-full border border-white/30 bg-slate-950/75 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-widest text-white backdrop-blur-md">
          {p.transaction}
        </span>
      </div>
      <div className="space-y-3 p-5">
        <h3 className="text-lg font-semibold leading-snug">{p.title}</h3>
        <p className="text-xs text-slate-600">
          {[p.neighborhood, p.city].filter(Boolean).join(" · ")}
        </p>
        <PublicPropertySpecs property={p} />
        <div className="border-t border-slate-100 pt-3">
          <p className="text-2xl font-semibold tracking-tight">
            {price === null ? "Consulte o valor" : brl(price)}
            {p.transaction === "aluguel" && (
              <span className="ml-1 text-sm font-normal text-slate-600">/mês</span>
            )}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {priceMode === "withCondo" ? "Valor + condomínio" : "Valor sem condomínio"}
            {p.code ? ` · Cód. ${p.code}` : ""}
          </p>
        </div>
      </div>
    </a>
  );
}
