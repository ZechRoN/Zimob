import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { parseDecimalInput } from "@/lib/money-input";

export function MoneyInput(props: ComponentProps<typeof Input>) {
  return (
    <Input
      {...props}
      type="text"
      inputMode="decimal"
      onChange={(event) => {
        event.currentTarget.setCustomValidity("");
        props.onChange?.(event);
      }}
      onBlur={(event) => {
        if (event.currentTarget.value.trim()) {
          try {
            const amount = parseDecimalInput(
              event.currentTarget.value,
              props.max ? Number(props.max) : undefined,
            );
            if (props.min !== undefined && amount < Number(props.min))
              throw new Error("Valor abaixo do mínimo permitido.");
            event.currentTarget.value = amount.toLocaleString("pt-BR", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            });
            event.currentTarget.setCustomValidity("");
          } catch (error) {
            event.currentTarget.setCustomValidity((error as Error).message);
          }
        }
        props.onBlur?.(event);
      }}
    />
  );
}
