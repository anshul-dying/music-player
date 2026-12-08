import React from "react";
import { Slot } from "radix-ui";
import { cn } from "../utils/cn";

export interface BoxProps extends React.HTMLAttributes<HTMLElement> {
  as?: React.ElementType;
  asChild?: boolean;
  children?: React.ReactNode;
}

export const Box = React.forwardRef<HTMLElement, BoxProps>(
  ({ as: Component = "div", asChild = false, className, children, ...props }, ref) => {
    const Comp = asChild ? Slot.Root : Component;
    return (
      <Comp ref={ref} data-slot="box" className={cn(className)} {...props}>
        {children}
      </Comp>
    );
  }
);

Box.displayName = "Box";
