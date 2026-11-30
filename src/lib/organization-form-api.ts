import { grazuRequest } from "./grazu-api";

export interface OrganizationFormValues {
  name: string;
  type: string;
  sector: string;
  province: string;
  city: string;
  district: string;
  village: string;
  provinceCode: string | null;
  cityCode: string | null;
  districtCode: string | null;
  villageCode: string | null;
  address: string;
  contactEmail: string;
  contactPhone: string;
  website: string;
}
export const emptyOrganizationForm: OrganizationFormValues = {
  name: "",
  type: "",
  sector: "",
  province: "",
  city: "",
  district: "",
  village: "",
  provinceCode: null,
  cityCode: null,
  districtCode: null,
  villageCode: null,
  address: "",
  contactEmail: "",
  contactPhone: "",
  website: "",
};
export interface OrganizationOption {
  id: string;
  kind: "type" | "sector";
  name: string;
}
export interface RegionOption {
  code: string;
  name: string;
}
export function organizationOptions(kind: "type" | "sector", signal?: AbortSignal) {
  return grazuRequest<{ items: OrganizationOption[] }>(
    `/organizations/options?kind=${kind}`,
    signal ? { signal } : {},
  );
}
export function addOrganizationOption(kind: "type" | "sector", name: string) {
  return grazuRequest<OrganizationOption>("/organizations/options", {
    method: "POST",
    body: JSON.stringify({ kind, name }),
  });
}
export function organizationRegionChildren(
  level: "districts" | "villages",
  code: string,
  signal?: AbortSignal,
) {
  return grazuRequest<{ items: RegionOption[] }>(
    `/organization-regions/${level}/${encodeURIComponent(code)}`,
    signal ? { signal } : {},
  );
}
export function validateOrganizationForm(value: OrganizationFormValues, requireRegion: boolean) {
  if (!value.name.trim() || !value.type.trim()) return "Nama dan jenis organisasi wajib diisi.";
  if (
    requireRegion &&
    (!value.provinceCode || !value.cityCode || !value.districtCode || !value.villageCode)
  )
    return "Pilih provinsi, kabupaten/kota, kecamatan, dan kelurahan/desa.";
  if (value.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.contactEmail.trim()))
    return "Email organisasi tidak valid.";
  if (value.website.trim()) {
    try {
      const url = new URL(value.website.trim());
      if (!["http:", "https:"].includes(url.protocol) || !url.hostname)
        return "Website harus menggunakan URL HTTP atau HTTPS.";
    } catch {
      return "Website harus menggunakan URL HTTP atau HTTPS.";
    }
  }
  return "";
}
