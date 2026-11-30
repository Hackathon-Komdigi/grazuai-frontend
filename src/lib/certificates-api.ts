import { grazuRequest } from "@/lib/grazu-api";

export const certificateKinds = ["risk", "ethics", "security", "main"] as const;
export type CertificateKind = (typeof certificateKinds)[number];
export type CertificateStatus = "active" | "expired" | "revoked" | "superseded";

export const certificateStatusLabels: Record<CertificateStatus, string> = {
  active: "Berlaku",
  expired: "Kedaluwarsa",
  revoked: "Dicabut",
  superseded: "Digantikan",
};

export const certificateLabels: Record<CertificateKind, string> = {
  risk: "Sertifikat Penilaian Resiko AI",
  ethics: "Sertifikat Penilaian Etika AI",
  security: "Sertifikat Asesmen Keamanan AI",
  main: "Sertifikat Utama",
};

export type UseCaseCertificate = {
  id: string;
  useCaseId: string;
  useCaseTitle: string;
  organizationId: string;
  organizationName: string;
  type: CertificateKind;
  content: string;
  number: string;
  serial: string;
  issuedBy: string;
  issuedByName: string;
  issuedAt: string;
  expiresAt: string;
  status: CertificateStatus;
  revokedReason?: string | null;
};

export const certificatePdfUrl = (id: string) =>
  `/api/v1/certificates/${encodeURIComponent(id)}/pdf`;
export const certificatePublicUrl = (number: string) => `/c/${encodeURIComponent(number)}`;

export type PublicCertificate = Pick<
  UseCaseCertificate,
  | "id"
  | "number"
  | "serial"
  | "type"
  | "useCaseTitle"
  | "organizationName"
  | "issuedAt"
  | "expiresAt"
  | "status"
>;

export function listPublicCertificates(signal?: AbortSignal) {
  return grazuRequest<{ items: PublicCertificate[] }>(
    "/certificates/public",
    signal ? { signal } : {},
  );
}

export function listCertificates(signal?: AbortSignal) {
  return grazuRequest<{ items: UseCaseCertificate[] }>("/certificates", signal ? { signal } : {});
}

export function listUseCaseCertificates(id: string, signal?: AbortSignal) {
  return grazuRequest<{ items: UseCaseCertificate[] }>(
    `/use-cases/${encodeURIComponent(id)}/certificates`,
    signal ? { signal } : {},
  );
}

export function certificateValidityDays(signal?: AbortSignal) {
  return grazuRequest<{ validityDays: number }>(
    "/certificates/issuance-configuration",
    signal ? { signal } : {},
  );
}

export function issueUseCaseCertificates(
  id: string,
  types: CertificateKind[],
  reissueTypes: CertificateKind[],
  expiresOn: Partial<Record<CertificateKind, string>>,
) {
  return grazuRequest<{ issued: number }>(`/use-cases/${encodeURIComponent(id)}/certificates`, {
    method: "POST",
    body: JSON.stringify({ types, reissueTypes, expiresOn }),
  });
}

export function revokeCertificate(id: string, reason: string) {
  return grazuRequest<{ status: "revoked" }>(`/certificates/${encodeURIComponent(id)}/revoke`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}
