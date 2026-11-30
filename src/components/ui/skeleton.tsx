import { cn } from "@/lib/utils";

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...props}
      aria-hidden="true"
      className={cn("loading-skeleton rounded-md bg-primary/10", className)}
    />
  );
}

export { Skeleton };
