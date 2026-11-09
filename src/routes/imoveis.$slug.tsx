import { CompanyIdentity } from "@/components/company-identity";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { callBackend } from "@/integrations/supabase/api";
import { defaultShowcaseFilters, filterShowcaseProperties } from "@/lib/showcase-filters";
import { PublicHeader, PublicFooter } from "@/components/public-showcase-layout";
import { ShowcaseFiltersPanel } from "@/components/showcase-filters-panel";
import { SlidersHorizontal, ChevronDown } from "lucide-react";
import { PublicPropertyCard } from "@/components/public-property-card";
import { PublicPropertyPreview } from "@/components/public-property-preview";

export const Route = createFileRoute("/imoveis/$slug")({
  head: ({ params }) => ({
    meta: [
      { title: `Coleção de imóveis — ${params.slug}` },
      {
        name: "description",
        content: "Seleção curada de residências e propriedades de alto padrão.",
      },
      { property: "og:title", content: `Imóveis — ${params.slug}` },
      { property: "og:type", content: "website" },
    ],
  }),
  component: VitrineLuxe,
});

function VitrineLuxe() {
  const { slug } = Route.useParams();
  const q = useQuery({
    queryKey: ["luxe-vitrine", slug],
    queryFn: async () => callBackend("/api/public", { action: "catalog", slug }),
  });

  const [filters, setFilters] = useState(defaultShowcaseFilters);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [preview, setPreview] = useState<Record<string, any> | null>(null);
  const activeFilters = Object.entries(filters).filter(
    ([key, value]) => value !== defaultShowcaseFilters[key as keyof typeof filters],
  ).length;
  const properties = q.data?.properties ?? [];
  const filtered = useMemo(
    () => filterShowcaseProperties(properties, filters),
    [properties, filters],
  );

  if (q.isLoading) {
    return (
      <div className="public-showcase min-h-screen bg-[var(--luxe-ivory)] flex items-center justify-center font-sans-luxe text-[var(--luxe-charcoal)]/60 text-sm tracking-luxe uppercase">
        Carregando coleção...
      </div>
    );
  }
  if (!q.data?.company) {
    return (
      <div className="public-showcase min-h-screen bg-[var(--luxe-ivory)] flex items-center justify-center font-sans-luxe">
        <div className="text-center">
          <h1 className="font-serif-luxe text-4xl mb-2">Imobiliária não encontrada</h1>
          <p className="text-[var(--luxe-charcoal)]/60">Verifique o link e tente novamente.</p>
        </div>
      </div>
    );
  }

  const c = q.data.company as any;
  const hero =
    q.data.properties?.[0]?.photos?.[0] ??
    "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=2400&q=80";

  return (
    <div className="public-showcase min-h-screen bg-[var(--luxe-ivory)] text-[var(--luxe-charcoal)] font-sans-luxe">
      <PublicHeader c={c} slug={slug} />

      {/* HERO */}
      <section className="relative w-full overflow-hidden">
        <motion.img
          initial={{ scale: 1.08, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 1.8, ease: [0.2, 0.7, 0.2, 1] }}
          src={hero}
          alt={c.name}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/50 to-black/80" />
        <div className="relative min-h-[clamp(370px,54vh,540px)] flex flex-col items-center justify-center text-center text-white px-6 pt-28 pb-10">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 1 }}
          >
            <div className="tracking-luxe text-[11px] uppercase text-white/90 mb-4">
              Coleção exclusiva
            </div>
            <h1 className="font-serif-luxe text-4xl md:text-5xl lg:text-6xl leading-[1.05] max-w-4xl">
              <CompanyIdentity
                name={c.name}
                logoUrl={c.logo_url}
                large
                className="block max-w-[80vw] md:max-w-3xl [&_img]:max-h-24 md:[&_img]:max-h-32"
              />
            </h1>
            <p className="mt-4 max-w-xl mx-auto line-clamp-3 text-white/90 text-base md:text-lg font-light">
              {c.settings?.vitrine_descricao ??
                "Residências cuidadosamente selecionadas para quem busca o extraordinário."}
            </p>
          </motion.div>

          <a
            href="#colecao"
            className="mt-6 rounded-full border border-white/50 px-7 py-3 text-sm text-white hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            Encontre seu imóvel
          </a>
        </div>
      </section>

      <section
        id="colecao"
        aria-label="Coleção de imóveis"
        className="scroll-mt-24 container mx-auto px-6 pt-12"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p role="status" className="text-sm text-slate-700">
            {filtered.length} {filtered.length === 1 ? "imóvel encontrado" : "imóveis encontrados"}
          </p>
          <button
            type="button"
            aria-expanded={filtersOpen}
            aria-controls="showcase-filters"
            onClick={() => setFiltersOpen(!filtersOpen)}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-900 shadow-sm hover:bg-slate-50"
          >
            <SlidersHorizontal size={17} aria-hidden="true" />
            Filtros
            {activeFilters > 0 && (
              <span className="rounded-full bg-slate-950 px-2 py-0.5 text-xs text-white">
                {activeFilters}
              </span>
            )}
            <ChevronDown size={16} className={filtersOpen ? "rotate-180" : ""} aria-hidden="true" />
          </button>
        </div>
        <div id="showcase-filters" hidden={!filtersOpen} className="mt-6">
          <ShowcaseFiltersPanel properties={properties} filters={filters} onChange={setFilters} />
        </div>
      </section>

      {/* GRID */}
      <main className="container mx-auto px-6 py-10">
        {filtered.length === 0 ? (
          <div className="text-center py-32">
            <div className="font-serif-luxe text-3xl mb-3">Nenhuma residência encontrada</div>
            <p className="text-[var(--luxe-charcoal)]/60">
              Ajuste os filtros para descobrir nossa coleção.
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-10 lg:gap-14">
            {filtered.map((p: any, i: number) => (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ duration: 0.7, delay: (i % 6) * 0.05, ease: [0.2, 0.7, 0.2, 1] }}
              >
                <PublicPropertyCard
                  property={p}
                  slug={slug}
                  priceMode={filters.priceMode}
                  onOpen={setPreview}
                />
              </motion.div>
            ))}
          </div>
        )}
      </main>

      {preview && (
        <PublicPropertyPreview
          key={preview.id}
          property={preview}
          slug={slug}
          onClose={() => setPreview(null)}
        />
      )}
      <PublicFooter c={c} />
    </div>
  );
}
