import * as React from "react";
import { type VariantProps, cva } from "class-variance-authority";
import { cn } from "@/lib/utils";

// As formas e cores ficam em app/globals.css, junto das chamadas do site.
const buttonVariants = cva("btn", {
  variants: {
    variant: { primary: "btn-primary", coral: "btn-coral", mint: "btn-primary", blue: "btn-blue", outline: "btn-outline" },
    size: { sm: "", md: "", lg: "btn-lg" }
  },
  defaultVariants: { variant: "primary", size: "md" }
});

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => (
    <button className={cn(buttonVariants({ variant, size, className }))} type={type} ref={ref} {...props} />
  )
);

Button.displayName = "Button";

export { buttonVariants };
