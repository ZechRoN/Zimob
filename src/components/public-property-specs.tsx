import { BedDouble, Bath, ScanLine, Car } from "lucide-react";
import { propertySpecs } from "../lib/public-property";

const icons = { bedrooms: BedDouble, bathrooms: Bath, area: ScanLine, parking: Car };
export function PublicPropertySpecs({ property }: { property: Record<string, unknown> }) {
  return (
    <dl className="flex flex-wrap gap-x-5 gap-y-3 text-sm text-slate-700">
      {propertySpecs(property).map((spec) => {
        const Icon = icons[spec.key as keyof typeof icons];
        return (
          <div key={spec.key} className="flex items-center gap-1.5" title={spec.label}>
            <dt className="flex items-center">
              <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-500" />
              <span className="sr-only">{spec.label}</span>
            </dt>
            <dd>
              {spec.value === null ? (
                <span aria-label="Não informado">—</span>
              ) : (
                spec.value.toLocaleString("pt-BR")
              )}
              {spec.unit && ` ${spec.unit}`}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
