import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export function AssessmentStartButton({
  name,
  buttonLabel,
  disabled = false,
  pending = false,
  adminExempt = false,
  onConfirm,
}: {
  name: string;
  buttonLabel: string;
  disabled?: boolean;
  pending?: boolean;
  adminExempt?: boolean | undefined;
  onConfirm: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)} disabled={disabled || pending}>
        {pending ? "Mengirim…" : buttonLabel}
      </Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apakah kamu yakin menjalankan asesmen {name}?</AlertDialogTitle>
            <AlertDialogDescription>
              {adminExempt
                ? "Sebagai admin platform, asesmen ini tidak mengurangi Kredit AI organisasi."
                : "Asesmen ini akan menggunakan 1 Kredit AI."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batalkan</AlertDialogCancel>
            <AlertDialogAction onClick={onConfirm}>Setuju dan Jalankan {name}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
