import { CompanyIdentity } from "@/components/company-identity";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { callBackend } from "@/integrations/supabase/api";
import {
  defaultShowcaseFilters,
  filterShowcaseProperties,
  showcasePrice,
} from "@/lib/showcase-filters";
import { PublicHeader, PublicFooter } from "@/components/public-showcase-layout";
import { ShowcaseFiltersPanel } from "@/components/showcase-filters-panel";
import { brl } from "@/lib/format";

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
  const properties = q.data?.properties ?? [];
  const filtered = useMemo(
    () => filterShowcaseProperties(properties, filters),
    [properties, filters],
  );

  if (q.isLoading) {
    return (
      <div className="min-h-screen bg-[var(--luxe-ivory)] flex items-center justify-center font-sans-luxe text-[var(--luxe-charcoal)]/60 text-sm tracking-luxe uppercase">
        Carregando coleção...
      </div>
    );
  }
  if (!q.data?.company) {
    return (
      <div className="min-h-screen bg-[var(--luxe-ivory)] flex items-center justify-center font-sans-luxe">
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
    <div className="min-h-screen bg-[var(--luxe-ivory)] text-[var(--luxe-charcoal)] font-sans-luxe">
      <PublicHeader c={c} slug={slug} />

      {/* HERO */}
      <section className="relative h-[88vh] min-h-[600px] w-full overflow-hidden">
        <motion.img
          initial={{ scale: 1.08, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 1.8, ease: [0.2, 0.7, 0.2, 1] }}
          src={hero}
          alt={c.name}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/50 to-black/80" />
        <div className="relative h-full flex flex-col items-center justify-center text-center text-primary-foreground px-6">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 1 }}
          >
            <div className="tracking-luxe text-[11px] uppercase text-[var(--luxe-gold)] mb-4">
              Coleção exclusiva
            </div>
            <h1 className="font-serif-luxe text-5xl md:text-7xl lg:text-8xl leading-[1.05] max-w-4xl">
              <CompanyIdentity
                name={c.name}
                logoUrl={c.logo_url}
                large
                className="block max-w-[80vw] md:max-w-3xl"
              />
            </h1>
            <p className="mt-6 max-w-xl mx-auto text-primary-foreground/75 text-base md:text-lg font-light">
              {c.settings?.vitrine_descricao ??
                "Residências cuidadosamente selecionadas para quem busca o extraordinário."}
            </p>
          </motion.div>

          <a
            href="#colecao"
            className="mt-10 rounded-full border border-white/50 px-7 py-3 text-sm text-white hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"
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
        <ShowcaseFiltersPanel properties={properties} filters={filters} onChange={setFilters} />
        <p role="status" className="mt-6 text-sm text-[var(--luxe-charcoal)]/75">
          {filtered.length} {filtered.length === 1 ? "imóvel encontrado" : "imóveis encontrados"}
        </p>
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
                <Link
                  to="/imovel/$slug/$id"
                  params={{ slug, id: p.id }}
                  className="group block cursor-pointer"
                >
                  <div className="relative aspect-[4/5] overflow-hidden bg-[var(--luxe-ivory-soft)]">
                    {p.photos?.[0] ? (
                      <img
                        src={p.photos[0]}
                        alt={p.title}
                        loading="lazy"
                        className="absolute inset-0 w-full h-full object-cover transition-transform duration-[1400ms] ease-[cubic-bezier(.2,.7,.2,1)] group-hover:scale-[1.05]"
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center text-[var(--luxe-charcoal)]/30 text-xs uppercase tracking-luxe">
                        Sem foto
                      </div>
                    )}
                    <div className="absolute top-4 left-4 text-[10px] uppercase tracking-luxe text-[var(--luxe-gold)] bg-black/40 backdrop-blur-sm px-3 py-1.5">
                      {p.transaction}
                    </div>
                  </div>
                  <div className="pt-5 pb-2">
                    <h3 className="font-serif-luxe text-2xl leading-tight group-hover:text-[var(--luxe-gold)] transition-colors duration-500">
                      {showcasePrice(p, filters.priceMode) === null
                        ? "Consulte o valor"
                        : brl(showcasePrice(p, filters.priceMode)!)}
                      {p.transaction === "aluguel" && (
                        <span className="text-sm text-[var(--luxe-charcoal)]/40 font-sans-luxe font-light">
                          {" "}
                          /mês
                        </span>
                      )}
                    </h3>
                    <p className="mt-2 text-xs text-[var(--luxe-charcoal)]/70">
                      {filters.priceMode === "withCondo"
                        ? "Valor + condomínio"
                        : "Valor sem condomínio"}
                      {p.code ? ` · Cód. ${p.code}` : ""}
                    </p>
                    <div className="mt-2 text-xs uppercase tracking-wider text-[var(--luxe-charcoal)]/50">
                      {[p.neighborhood, p.city].filter(Boolean).join(" · ")}
                    </div>
                    <div className="mt-1 text-sm text-[var(--luxe-charcoal)]/65 font-light">
                      {[
                        p.bedrooms && `${p.bedrooms} dorm`,
                        p.area_useful && `${p.area_useful} m²`,
                        p.parking && `${p.parking} vaga${p.parking > 1 ? "s" : ""}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </main>

      <PublicFooter c={c} />
    </div>
  );
}
