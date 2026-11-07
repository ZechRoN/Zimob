import { defaultShowcaseFilters, type ShowcaseFilters } from "@/lib/showcase-filters";

type Props = {
  properties: Record<string, any>[];
  filters: ShowcaseFilters;
  onChange: (filters: ShowcaseFilters) => void;
};
const control =
  "mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700";

export function ShowcaseFiltersPanel({ properties, filters, onChange }: Props) {
  const update = (key: keyof ShowcaseFilters, value: string) =>
    onChange({ ...filters, [key]: value });
  const options = (key: string) =>
    [...new Set(properties.map((p) => p[key]).filter(Boolean) as string[])].sort((a, b) =>
      a.localeCompare(b, "pt-BR"),
    );
  return (
    <form
      onSubmit={(event) => event.preventDefault()}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7"
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif-luxe text-3xl text-slate-900">Encontre seu próximo lugar</h2>
        <button
          type="button"
          onClick={() => onChange({ ...defaultShowcaseFilters })}
          className="min-h-11 rounded-lg px-3 text-sm text-slate-700 underline underline-offset-4 focus-visible:outline focus-visible:outline-2"
        >
          Limpar filtros
        </button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm font-medium text-slate-700">
          Busca
          <input
            value={filters.search}
            onChange={(e) => update("search", e.target.value)}
            placeholder="Título, bairro ou cidade"
            className={control}
            type="search"
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Código do imóvel
          <input
            value={filters.code}
            onChange={(e) => update("code", e.target.value)}
            placeholder="Ex.: AP-001"
            className={control}
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Transação
          <select
            value={filters.transaction}
            onChange={(e) => update("transaction", e.target.value)}
            className={control}
          >
            <option value="todos">Todas as transações</option>
            <option value="venda">Venda</option>
            <option value="aluguel">Aluguel</option>
            <option value="temporada">Temporada</option>
          </select>
        </label>
        {(
          [
            ["city", "Cidade", "Todas as cidades"],
            ["neighborhood", "Bairro", "Todos os bairros"],
          ] as const
        ).map(([key, title, all]) => (
          <label key={key} className="text-sm font-medium text-slate-700">
            {title}
            <select
              value={filters[key]}
              onChange={(e) => update(key, e.target.value)}
              className={control}
            >
              <option value="todos">{all}</option>
              {options(key).map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
        ))}
        {(
          [
            ["bedrooms", "Quartos (mín.)"],
            ["bathrooms", "Banheiros (mín.)"],
            ["parking", "Vagas (mín.)"],
          ] as const
        ).map(([key, title]) => (
          <label key={key} className="text-sm font-medium text-slate-700">
            {title}
            <select
              value={filters[key]}
              onChange={(e) => update(key, e.target.value)}
              className={control}
            >
              <option value="">Qualquer quantidade</option>
              {[0, 1, 2, 3, 4, 5].map((value) => (
                <option key={value} value={value}>
                  {value} ou mais
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <fieldset className="mt-6 border-t border-slate-200 pt-5">
        <legend className="px-1 text-sm font-medium text-slate-800">Faixas de valor em R$</legend>
        <label className="block max-w-sm text-sm font-medium text-slate-700">
          Comparar valor
          <select
            value={filters.priceMode}
            onChange={(e) => update("priceMode", e.target.value)}
            className={control}
          >
            <option value="withoutCondo">Sem condomínio — apenas imóvel</option>
            <option value="withCondo">Com condomínio — imóvel + condomínio</option>
          </select>
        </label>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(
            [
              ["priceMin", "Imóvel / total mínimo"],
              ["priceMax", "Imóvel / total máximo"],
              ["condoMin", "Condomínio mínimo"],
              ["condoMax", "Condomínio máximo"],
            ] as const
          ).map(([key, title]) => (
            <label key={key} className="text-sm font-medium text-slate-700">
              {title}
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={filters[key]}
                onChange={(e) => update(key, e.target.value)}
                placeholder="Sem limite"
                className={control}
              />
            </label>
          ))}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-slate-600">
          O total considera o valor do imóvel e a taxa de condomínio informada. IPTU e outros
          encargos não entram nesta comparação. Os filtros se combinam automaticamente.
        </p>
      </fieldset>
    </form>
  );
}
