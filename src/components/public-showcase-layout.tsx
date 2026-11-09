import { CompanyIdentity } from "@/components/company-identity";
import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Menu, X, Phone, Mail, ArrowUpRight } from "lucide-react";

export function PublicHeader({ c, slug }: { c: any; slug: string }) {
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (/^#[0-9a-f]{6}$/i.test(c.cor_primaria || ""))
      document.documentElement.style.setProperty("--luxe-gold", c.cor_primaria);
    return () => {
      document.documentElement.style.removeProperty("--luxe-gold");
    };
  }, [c.cor_primaria]);
  const links = (
    <>
      <Link
        to="/imoveis/$slug"
        params={{ slug }}
        onClick={() => setMenuOpen(false)}
        className="rounded-lg px-3 py-3 hover:bg-white/10 focus-visible:outline focus-visible:outline-2"
      >
        Imóveis
      </Link>
      <a
        href="#sobre"
        onClick={() => setMenuOpen(false)}
        className="rounded-lg px-3 py-3 hover:bg-white/10"
      >
        Sobre
      </a>
      <a
        href="#contato"
        onClick={() => setMenuOpen(false)}
        className="rounded-lg px-3 py-3 hover:bg-white/10"
      >
        Contato
      </a>
    </>
  );
  return (
    <header className="public-glass-header fixed inset-x-0 top-0 z-40 text-white">
      <div className="container mx-auto flex min-h-20 items-center justify-between gap-4 px-6 py-3">
        <Link
          to="/imoveis/$slug"
          params={{ slug }}
          aria-label={`${c.name} — imóveis`}
          className="min-w-0 flex items-center gap-3"
        >
          <span className="min-w-0">
            <CompanyIdentity
              name={c.name}
              logoUrl={c.logo_url}
              className="block truncate font-serif-luxe text-xl md:text-2xl"
            />
            {c.creci && (
              <span className="block text-[10px] tracking-wider text-slate-300">
                CRECI {c.creci}
              </span>
            )}
          </span>
        </Link>
        <nav aria-label="Navegação principal" className="hidden items-center gap-2 text-sm md:flex">
          {links}
        </nav>
        <button
          type="button"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
          aria-expanded={menuOpen}
          aria-controls="public-mobile-menu"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/30 md:hidden"
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
      {menuOpen && (
        <nav
          id="public-mobile-menu"
          aria-label="Navegação móvel"
          className="flex flex-col border-t border-white/15 px-6 pb-4 text-sm md:hidden"
        >
          {links}
        </nav>
      )}
    </header>
  );
}

export function PublicFooter({ c }: { c: any }) {
  return (
    <footer
      id="contato"
      className="public-glass-footer relative mt-16 scroll-mt-24 overflow-hidden text-white"
    >
      <div className="relative container mx-auto grid gap-8 divide-y divide-white/20 px-6 py-12 md:grid-cols-[1.4fr_1fr_1fr] md:divide-y-0 md:divide-x md:py-16">
        <div id="sobre" className="scroll-mt-24 md:pr-8">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-300">Seu próximo capítulo</p>
          <h2 className="mt-3 font-serif-luxe text-3xl">{c.name}</h2>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-300">
            {c.settings?.vitrine_descricao ||
              "Imóveis selecionados e atendimento próximo para encontrar o lugar que combina com você."}
          </p>
          {c.creci && <p className="mt-4 text-xs text-slate-300">CRECI {c.creci}</p>}
        </div>
        <div className="pt-8 md:pt-0 md:pl-8">
          <h3 className="text-sm font-semibold">Vamos conversar</h3>
          <div className="mt-5 flex flex-col items-start gap-4 text-sm text-slate-200">
            {c.telefone && (
              <a
                href={`tel:${c.telefone.replace(/[^\d+]/g, "")}`}
                className="flex min-h-11 items-center gap-3 hover:underline"
              >
                <Phone size={16} aria-hidden="true" />
                {c.telefone}
              </a>
            )}
            {c.email && (
              <a
                href={`mailto:${c.email}`}
                className="flex min-h-11 max-w-full items-center gap-3 break-all hover:underline"
              >
                <Mail size={16} className="shrink-0" aria-hidden="true" />
                {c.email}
              </a>
            )}
            {!c.telefone && !c.email && (
              <p className="leading-relaxed">
                Registre seu interesse na página do imóvel para falar com nossa equipe.
              </p>
            )}
          </div>
        </div>
        <div className="pt-8 md:pt-0 md:pl-8">
          <h3 className="text-sm font-semibold">Explore a coleção</h3>
          <Link
            to="/imoveis/$slug"
            params={{ slug: c.slug }}
            className="mt-5 inline-flex min-h-11 items-center gap-3 rounded-full border border-white/35 px-5 py-3 text-sm hover:bg-white/10"
          >
            Ver imóveis <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
      <div className="border-t border-white/15 px-6 py-6 text-center text-xs leading-relaxed text-slate-300">
        © {new Date().getFullYear()} {c.name} · Zimob
      </div>
    </footer>
  );
}
