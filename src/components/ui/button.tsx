import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline:
          "border border-input bg-background hover:bg-accent/15 hover:text-foreground hover:border-accent/50",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost: "hover:bg-accent/15 hover:text-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        accent: "bg-accent text-accent-foreground hover:bg-accent/90",
        accentSoft:
          "border border-accent/50 bg-accent/10 text-accent hover:bg-accent/15 hover:border-accent/70",
        /** Hex-style: thin muted border, transparent fill */
        hexOutline:
          "border border-border bg-transparent text-landing-muted hover:border-foreground/25 hover:bg-muted/60 hover:text-foreground dark:border-white/15 dark:hover:border-white/25 dark:hover:bg-white/[0.03]",
        /** Hex-style highlight CTA: luminous light border, soft dark fill */
        hexHighlight:
          "border border-accent/70 bg-accent/10 text-foreground hover:bg-accent/15 hover:border-accent dark:bg-white/[0.04] dark:shadow-[0_0_20px_-8px_hsl(var(--accent)/0.55)] dark:hover:bg-white/[0.07]",
        /** Editorial Warm Minimalism pill buttons */
        editorialPrimary:
          "rounded-full bg-anchor text-anchor-foreground hover:bg-anchor/90 shadow-sm",
        editorialOutline:
          "rounded-full border border-border bg-card text-foreground hover:bg-muted hover:border-foreground/25",
        editorialInverted:
          "rounded-full bg-anchor-foreground text-anchor hover:bg-anchor-foreground/90",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-md px-3",
        lg: "h-12 rounded-full px-8",
        xl: "h-14 rounded-full px-10 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
