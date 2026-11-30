import { useCallback, useState, type ImgHTMLAttributes } from "react";
import { ImageOff } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** The caller supplies an aspect ratio or fixed size to reserve the image's space. */
export function LoadingImage(props: ImgHTMLAttributes<HTMLImageElement>) {
  return <ImageState key={props.src} {...props} />;
}

function ImageState({
  className,
  alt = "",
  onLoad,
  onError,
  ...props
}: ImgHTMLAttributes<HTMLImageElement>) {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const ref = useCallback((node: HTMLImageElement | null) => {
    if (node?.complete) setState(node.naturalWidth > 0 ? "ready" : "error");
  }, []);
  return (
    <span className={cn("relative block overflow-hidden bg-primary/10", className)}>
      {state === "loading" && <Skeleton className="absolute inset-0 size-full rounded-none" />}
      {state === "error" ? (
        <span
          role="img"
          aria-label={`${alt || "Gambar"} (gambar tidak tersedia)`}
          className="absolute inset-0 flex items-center justify-center bg-muted text-muted-foreground"
        >
          <ImageOff aria-hidden="true" className="size-6" />
        </span>
      ) : (
        <img
          {...props}
          ref={ref}
          alt={alt}
          className={cn(
            "absolute inset-0 size-full object-cover",
            state === "loading" ? "opacity-0" : "loading-reveal",
          )}
          onLoad={(event) => {
            setState("ready");
            onLoad?.(event);
          }}
          onError={(event) => {
            setState("error");
            onError?.(event);
          }}
        />
      )}
    </span>
  );
}
