"use client";

import * as React from "react";
import * as LabelPrimitive from "@radix-ui/react-label";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";
import { ContextHelp } from "@/components/context-help";
import { fieldHelp } from "@/lib/tutorial-help";

const labelVariants = cva(
  "text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70",
);
const labelText = (children: React.ReactNode): string =>
  React.Children.toArray(children)
    .filter((value) => typeof value === "string" || typeof value === "number")
    .join("");

const Label = React.forwardRef<
  React.ElementRef<typeof LabelPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root> & VariantProps<typeof labelVariants>
>(({ className, children, ...props }, ref) => (
  <>
    <LabelPrimitive.Root ref={ref} className={cn(labelVariants(), className)} {...props}>
      {children}
    </LabelPrimitive.Root>
    {props.htmlFor && labelText(children) && (
      <ContextHelp text={fieldHelp(labelText(children))} label={"Ajuda: " + labelText(children)} />
    )}
  </>
));
Label.displayName = LabelPrimitive.Root.displayName;

export { Label };
