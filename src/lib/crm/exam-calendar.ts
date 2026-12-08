import type { SupabaseClient } from "@supabase/supabase-js";
import type { ScheduleAppointment } from "@/components/admin/schedule/types";
import { asLeadStatus } from "@/lib/crm/lead-status";

/**
 * Muayene randevuları takvimde: kaynak leads.exam_at (appointments değil —
 * o tablo, çakışma kısıtı ve WA hatırlatmaları yalnızca ameliyat içindir).
 * Takvim bileşenleri ScheduleAppointment beklediği için o şekle çevrilir.
 */

/** Pano durumundan takvim görünüm durumu. */
function examVisualStatus(leadStatus: string | null): string {
  const status = asLeadStatus(leadStatus);
  if (status === "muayeneye_gelmedi") return "cancelled";
  if (status === "yeni" || status === "arandi" || status === "muayene_randevulu") {
    return "scheduled";
  }
  return "completed";
}

type ExamLeadRow = {
  id: string;
  status: string | null;
  exam_at: string;
  contact_id: string | null;
  contacts:
    | { id: string; name: string | null; phone: string | null }
    | Array<{ id: string; name: string | null; phone: string | null }>
    | null;
};

export async function loadExamAppointments(
  supabase: SupabaseClient,
  fromIso: string,
  toIso: string,
  limit = 400,
): Promise<ScheduleAppointment[]> {
  const { data, error } = await supabase
    .from("leads")
    .select("id, status, exam_at, contact_id, contacts(id, name, phone)")
    .not("exam_at", "is", null)
    .gte("exam_at", fromIso)
    .lt("exam_at", toIso)
    .order("exam_at")
    .limit(limit);

  // Takvim ameliyatları muayene sorgusu yüzünden düşmesin.
  if (error) {
    console.error("[calendar] muayene randevuları yüklenemedi", error.message);
    return [];
  }

  return ((data ?? []) as ExamLeadRow[]).map((row) => ({
    id: `exam-${row.id}`,
    kind: "exam" as const,
    lead_id: row.id,
    title: "Muayene",
    starts_at: row.exam_at,
    ends_at: null,
    status: examVisualStatus(row.status),
    appointment_type: "consultation",
    location: null,
    notes: null,
    leads: {
      id: row.id,
      contact_id: row.contact_id ?? undefined,
      contacts: row.contacts,
    },
  }));
}
