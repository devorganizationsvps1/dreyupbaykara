export const LEAD_STATUSES = [
  "yeni",
  "arandi",
  "muayene_randevulu",
  "muayene_edildi",
  "operasyon_onerildi",
  "muayeneye_gelmedi",
  "ameliyat_olacak",
  "ameliyat_edildi",
  "bitti",
] as const;

export type LeadPipelineStatus = (typeof LEAD_STATUSES)[number];

/** Varsayılan UI dili (TR). EN/AR etiketleri de mevcut. */
export const LEAD_STATUS_LABEL: Record<LeadPipelineStatus, string> = {
  yeni: "Yeni",
  arandi: "Arandı",
  muayene_randevulu: "Muayene randevulu",
  muayene_edildi: "Muayene edildi",
  operasyon_onerildi: "Operasyon önerildi",
  muayeneye_gelmedi: "Muayeneye gelmedi",
  ameliyat_olacak: "Ameliyat olacak",
  ameliyat_edildi: "Ameliyat edildi",
  bitti: "Bitti",
};

export const LEAD_STATUS_LABEL_I18N: Record<
  "tr" | "en" | "ar",
  Record<LeadPipelineStatus, string>
> = {
  tr: {
    yeni: "Yeni",
    arandi: "Arandı",
    muayene_randevulu: "Muayene randevulu",
    muayene_edildi: "Muayene edildi",
    operasyon_onerildi: "Operasyon önerildi",
    muayeneye_gelmedi: "Muayeneye gelmedi",
    ameliyat_olacak: "Ameliyat olacak",
    ameliyat_edildi: "Ameliyat edildi",
    bitti: "Bitti",
  },
  en: {
    yeni: "New",
    arandi: "Called",
    muayene_randevulu: "Exam booked",
    muayene_edildi: "Examined",
    operasyon_onerildi: "Surgery recommended",
    muayeneye_gelmedi: "Missed exam",
    ameliyat_olacak: "Surgery planned",
    ameliyat_edildi: "Surgery done",
    bitti: "Done",
  },
  ar: {
    yeni: "جديد",
    arandi: "تم الاتصال",
    muayene_randevulu: "موعد فحص",
    muayene_edildi: "تم الفحص",
    operasyon_onerildi: "أوصي بالعملية",
    muayeneye_gelmedi: "لم يحضر للفحص",
    ameliyat_olacak: "سيتم إجراء العملية",
    ameliyat_edildi: "تمت العملية",
    bitti: "انتهى",
  },
};

/**
 * Renkler renk çemberinde kasıtlı olarak birbirinden uzak seçildi; yan yana
 * duran iki aşama asla aynı aileden olmasın diye:
 * yeni=gri, arandi=sarı, muayene grubu=camgöbeği/mavi/çivit (gelmedi=turuncu),
 * ameliyat_olacak=kırmızı, ameliyat_edildi=mor, bitti=yeşil.
 */
export const LEAD_STATUS_TONE: Record<LeadPipelineStatus, string> = {
  yeni: "bg-slate-100 text-slate-700",
  arandi: "bg-amber-100 text-amber-900",
  muayene_randevulu: "bg-cyan-100 text-cyan-900",
  muayene_edildi: "bg-blue-100 text-blue-900",
  operasyon_onerildi: "bg-indigo-100 text-indigo-900",
  muayeneye_gelmedi: "bg-orange-100 text-orange-900",
  ameliyat_olacak: "bg-rose-100 text-rose-900",
  ameliyat_edildi: "bg-purple-100 text-purple-900",
  bitti: "bg-green-100 text-green-900",
};

/**
 * Durum bloğunun gövdesi: rozetle aynı renk ailesi, bir ton açığı. Her aşama
 * panoda tek renkli bir blok olarak okunsun diye (kartlar blok içinde beyaz).
 */
export const LEAD_STATUS_SURFACE: Record<LeadPipelineStatus, string> = {
  yeni: "border-slate-200 bg-slate-50",
  arandi: "border-amber-200 bg-amber-50",
  muayene_randevulu: "border-cyan-200 bg-cyan-50",
  muayene_edildi: "border-blue-200 bg-blue-50",
  operasyon_onerildi: "border-indigo-200 bg-indigo-50",
  muayeneye_gelmedi: "border-orange-200 bg-orange-50",
  ameliyat_olacak: "border-rose-200 bg-rose-50",
  ameliyat_edildi: "border-purple-200 bg-purple-50",
  bitti: "border-green-200 bg-green-50",
};

/** Durum Panosu'nda "Muayene" başlığı altında birlikte duran aşamalar. */
export const EXAM_LEAD_STATUSES = [
  "muayene_randevulu",
  "muayene_edildi",
  "operasyon_onerildi",
  "muayeneye_gelmedi",
] as const satisfies readonly LeadPipelineStatus[];

export function isExamLeadStatus(status: string): boolean {
  return (EXAM_LEAD_STATUSES as readonly string[]).includes(status);
}

/** Pano grupları; label'lı grup çerçeveli bir başlık altında gösterilir. */
export const LEAD_STATUS_GROUPS: Array<{
  label: string | null;
  statuses: readonly LeadPipelineStatus[];
}> = [
  { label: null, statuses: ["yeni", "arandi"] },
  { label: "Muayene", statuses: EXAM_LEAD_STATUSES },
  { label: null, statuses: ["ameliyat_olacak", "ameliyat_edildi", "bitti"] },
];

export const CLOSED_LEAD_STATUSES: LeadPipelineStatus[] = ["bitti"];

export function isClosedLeadStatus(status: string): boolean {
  return CLOSED_LEAD_STATUSES.includes(status as LeadPipelineStatus);
}

/** Kapalı / sonuçlanmış (bitti). Sebep opsiyonel. */
export function isDoneStatus(status: string): boolean {
  return status === "bitti";
}

export type LeadStatusFilter = "all" | LeadPipelineStatus;

export const LEAD_STATUS_FILTERS: Array<{
  id: LeadStatusFilter;
  label: string;
}> = [
  { id: "all", label: "Tümü" },
  { id: "yeni", label: "Yeni" },
  { id: "arandi", label: "Arandı" },
  { id: "muayene_randevulu", label: "Muayene randevulu" },
  { id: "muayene_edildi", label: "Muayene edildi" },
  { id: "operasyon_onerildi", label: "Operasyon önerildi" },
  { id: "muayeneye_gelmedi", label: "Muayeneye gelmedi" },
  { id: "ameliyat_olacak", label: "Ameliyat olacak" },
  { id: "ameliyat_edildi", label: "Ameliyat edildi" },
  { id: "bitti", label: "Bitti" },
];

export function statusesForFilter(
  filter: LeadStatusFilter,
): LeadPipelineStatus[] | null {
  if (filter === "all") return null;
  if (LEAD_STATUSES.includes(filter as LeadPipelineStatus)) {
    return [filter as LeadPipelineStatus];
  }
  return null;
}

const LEGACY_STATUS_MAP: Record<string, LeadPipelineStatus> = {
  ulasilamadi: "arandi",
  randevulu: "muayene_randevulu",
  muayene_randevusu: "muayene_randevulu",
  muayeneye_geldi: "muayene_edildi",
  ameliyat_karari: "ameliyat_olacak",
  ameliyat_oldu: "ameliyat_edildi",
  donustu: "bitti",
  kayip: "bitti",
  iptal: "bitti",
};

export function asLeadStatus(
  value: string | null | undefined,
): LeadPipelineStatus {
  if (value && LEAD_STATUSES.includes(value as LeadPipelineStatus)) {
    return value as LeadPipelineStatus;
  }
  if (value && LEGACY_STATUS_MAP[value]) {
    return LEGACY_STATUS_MAP[value];
  }
  return "yeni";
}

const CLOSED_STAGES = new Set(["won", "lost", "spam"]);

/** Aktif talep: stage ∉ won/lost/spam; birden fazla varsa en yeni. */
export function pickActiveLead<
  T extends { stage: string; created_at: string },
>(leads: T[]): T | null {
  const active = leads
    .filter((lead) => !CLOSED_STAGES.has(lead.stage))
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
  return active[0] ?? null;
}

/** Liste / filtre: aktif talep; yoksa en yeni (bitti dahil). */
export function pickDisplayLead<
  T extends { stage: string; created_at: string },
>(leads: T[]): T | null {
  const active = pickActiveLead(leads);
  if (active) return active;
  const latest = [...leads].sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
  return latest[0] ?? null;
}
