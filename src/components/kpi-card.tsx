import { Card, CardContent } from "@/components/ui/card";
import type { LucideIcon } from "lucide-react";
import { ContextHelp } from '@/components/context-help';

export function KpiCard({ label, value, icon: Icon, hint }: { label: string; value: string | number; icon?: LucideIcon; hint?: string }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <div className="text-sm text-muted-foreground">{label}<ContextHelp text={hint||'Indicador de '+label.toLowerCase()+'. O valor reflete os registros e filtros disponíveis nesta página.'} label={'Ajuda: '+label}/></div>
          {Icon && <Icon className="h-4 w-4 text-brand" />}
        </div>
        <div className="text-3xl font-bold mt-2">{value}</div>
        {hint && <div className="text-xs text-muted-foreground mt-1">{hint}</div>}
      </CardContent>
    </Card>
  );
}
