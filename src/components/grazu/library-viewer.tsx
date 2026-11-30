import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  publicViewerLabels,
  setPublicViewer,
  usePublicViewer,
  type PublicViewer,
} from "@/lib/regulations";

/** Demo access switcher for the public library; real enforcement belongs to the backend. */
export function LibraryViewerSelect() {
  const viewer = usePublicViewer();
  return (
    <label className="flex items-center gap-2 text-xs text-muted-foreground">
      Lihat sebagai
      <Select value={viewer} onValueChange={(v) => setPublicViewer(v as PublicViewer)}>
        <SelectTrigger className="h-8 w-52" aria-label="Simulasi akses">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(Object.keys(publicViewerLabels) as PublicViewer[]).map((v) => (
            <SelectItem key={v} value={v}>
              {publicViewerLabels[v]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  );
}
