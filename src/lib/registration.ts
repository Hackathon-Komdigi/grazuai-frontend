import { validateFile } from "./documents";

export type RegistrationMethod = "manual" | "proposal";
export type RegistrationWorkflow = {
  method: RegistrationMethod | null;
  currentStep: number;
  proposalFile: File | null;
};
export const emptyRegistrationWorkflow = (): RegistrationWorkflow => ({
  method: null,
  currentStep: 0,
  proposalFile: null,
});
export function validateProposalFile(file: File | null): string | null {
  if (!file) return "Pilih satu dokumen proposal terlebih dahulu.";
  return validateFile(file.name, file.size, file.type);
}
export function hasUnsavedRegistration(
  values: Record<string, unknown>,
  automaticOrganization: string | null,
  proposal: File | null,
  attachmentCount: number,
  datasetActive: boolean,
  agreed: boolean,
): boolean {
  return Boolean(
    proposal ||
    attachmentCount ||
    datasetActive ||
    agreed ||
    Object.entries(values).some(([key, value]) => {
      if (key === "org" && automaticOrganization !== null && value === automaticOrganization)
        return false;
      return value !== null && value !== undefined && String(value).trim() !== "";
    }),
  );
}
