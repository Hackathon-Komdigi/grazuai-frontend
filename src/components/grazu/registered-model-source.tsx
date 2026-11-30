import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  ModelConfigPanel,
  ReadinessBadge,
  environmentLabel,
} from "@/components/grazu/model-config";
import { accessMethodOptions, authTypeOptions } from "@/lib/llm-config";
import { modelViewFor, useRegisteredModels, type ModelView } from "@/lib/registered-models";
import type { UseCase } from "@/lib/use-cases";

const th = "px-4 py-2.5 text-left text-[11px] font-medium text-muted-foreground";
const td = "px-4 py-3 align-top";

/** Registered model views scoped to the visible products (organization filter already applied). */
export function useScopedModelViews(products: UseCase[]) {
  const state = useRegisteredModels();
  return products
    .map((p) => ({ product: p, view: modelViewFor(state, p.id) }))
    .filter((x): x is { product: UseCase; view: ModelView } => !!x.view);
}

export const authText = (v: ModelView) =>
  v.endpoint
    ? `${authTypeOptions.find((o) => o.value === v.endpoint!.authType)?.label ?? "—"}${
        v.endpoint.credential.configured ? " · terkonfigurasi" : ""
      }`
    : "—";

/** Model-source view: one row per registered model identity, covering endpoint, HF, or both. */
export function RegisteredModelSource({
  items,
  open,
  onOpen,
}: {
  items: { product: UseCase; view: ModelView }[];
  open: ModelView | null;
  onOpen: (v: ModelView | null) => void;
}) {
  return (
    <section className="mb-8" aria-labelledby="model-source-title">
      <h2 id="model-source-title" className="text-base font-semibold">
        Sumber Model Terdaftar
      </h2>
      <p className="mb-3 mt-1 text-xs text-muted-foreground">
        Model LLM dari registrasi use case. Status menunjukkan kesiapan konfigurasi, bukan hasil
        pengujian.
      </p>
      <div className="overflow-x-auto rounded-md border bg-card">
        <table className="w-full min-w-[760px] text-xs">
          <thead className="border-b bg-muted/40">
            <tr>
              <th className={th}>Model</th>
              <th className={th}>Use Case</th>
              <th className={th}>Akses</th>
              <th className={th}>Endpoint / Repository</th>
              <th className={th}>Kesiapan</th>
              <th className={th}>
                <span className="sr-only">Aksi</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map(({ product, view }) => (
              <tr key={view.model.id} className="border-b last:border-0">
                <td className={td}>
                  <p className="font-medium">
                    {view.endpoint?.modelId || view.huggingFace?.modelId || view.model.id}
                  </p>
                  <p className="mt-1 text-muted-foreground">{view.model.id}</p>
                </td>
                <td className={td}>
                  <Link
                    to="/app/use-cases/$id"
                    params={{ id: product.id }}
                    className="text-link hover:underline"
                  >
                    {product.name}
                  </Link>
                </td>
                <td className={td}>
                  {accessMethodOptions.find((o) => o.value === view.model.accessMethod)?.label}
                </td>
                <td className={`${td} max-w-[280px]`}>
                  {view.endpoint && (
                    <p className="truncate font-mono text-[10px]">{view.endpoint.url}</p>
                  )}
                  {view.huggingFace && (
                    <p className="truncate font-mono text-[10px] text-muted-foreground">
                      {view.huggingFace.repositoryUrl}
                    </p>
                  )}
                </td>
                <td className={td}>
                  <ReadinessBadge modelType={product.modelType} view={view} />
                </td>
                <td className={`${td} text-right`}>
                  <Button size="sm" variant="ghost" onClick={() => onOpen(view)}>
                    Detail
                  </Button>
                </td>
              </tr>
            ))}
            {!items.length && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                  Belum ada model LLM yang dikonfigurasi melalui registrasi.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <ModelDetailSheet
        item={open ? (items.find((i) => i.view.model.id === open.model.id) ?? null) : null}
        onClose={() => onOpen(null)}
      />
    </section>
  );
}

function ModelDetailSheet({
  item,
  onClose,
}: {
  item: { product: UseCase; view: ModelView } | null;
  onClose: () => void;
}) {
  return (
    <Sheet open={!!item} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{item?.product.name}</SheetTitle>
          <SheetDescription>
            {item?.view.model.id} · Environment{" "}
            {environmentLabel(item?.view.model.authorization.environment ?? "")}
          </SheetDescription>
        </SheetHeader>
        {item && (
          <div className="px-4 pb-6">
            <ModelConfigPanel view={item.view} modelType={item.product.modelType} />
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
