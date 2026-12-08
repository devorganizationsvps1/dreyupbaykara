"use client";

import Link from "next/link";
import { Archive, CalendarClock, Undo2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  setLeadArchived,
  setLeadExamAt,
  setLeadStatus,
} from "@/app/admin/actions";
import { istanbulTimeInput, istanbulYmd } from "@/lib/date/tr";
import {
  asLeadStatus,
  isExamLeadStatus,
  LEAD_STATUS_GROUPS,
  LEAD_STATUS_LABEL,
  LEAD_STATUS_SURFACE,
  LEAD_STATUS_TONE,
  LEAD_STATUSES,
  type LeadPipelineStatus,
} from "@/lib/crm/lead-status";

const CARD_LINK_BASE =
  "inline-flex min-h-9 flex-1 items-center justify-center rounded-full px-3 text-[11px] font-semibold xl:min-h-8 xl:px-2";
const CARD_LINK_PRIMARY = `${CARD_LINK_BASE} bg-[#0b6b45] text-white active:bg-[#095538]`;
const CARD_LINK_SECONDARY = `${CARD_LINK_BASE} border border-[#0b6b45]/30 bg-white text-[#0b6b45] active:bg-[#e7f5ed]`;
const CARD_LINK_ARCHIVE = `${CARD_LINK_BASE} border border-[#123524]/15 bg-white text-[#466254] active:bg-[#f3f6f4]`;

export type PipelineLead = {
  id: string;
  status: string | null;
  needs_followup?: boolean | null;
  had_surgery?: boolean | null;
  lost_reason: string | null;
  created_at: string;
  exam_at?: string | null;
  contact_name: string | null;
  phone: string | null;
};

function leadsSnapshotKey(leads: PipelineLead[]) {
  return leads
    .map(
      (row) =>
        `${row.id}:${row.status}:${row.needs_followup ? 1 : 0}:${row.exam_at ?? ""}`,
    )
    .join("|");
}

function isInteractiveDragTarget(target: EventTarget | null) {
  return (
    target instanceof Element &&
    Boolean(target.closest("button, a, select, input, label"))
  );
}

/** Grup genişliği kolon sayısıyla orantılı (Tailwind sınıfları sabit olmalı). */
const GROUP_FLEX: Record<number, string> = {
  2: "xl:flex-[2_1_0%]",
  3: "xl:flex-[3_1_0%]",
  4: "xl:flex-[4_1_0%]",
};

function examTime(row: PipelineLead): number | null {
  if (!row.exam_at) return null;
  const ms = new Date(row.exam_at).getTime();
  return Number.isNaN(ms) ? null : ms;
}

function formatExamAt(iso: string): string {
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

/**
 * Muayene randevusu tarihi: tarih + saat ayrı alanlar (dar kartta
 * datetime-local sığmıyor). Kayıtlı tarih varsa rozet + "Değiştir".
 */
function ExamDateField({
  examAt,
  editable,
  onSave,
}: {
  examAt: string | null | undefined;
  editable: boolean;
  onSave: (value: string | null) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  // Render sırasında Date.now() çağrılmasın (react-hooks/purity).
  const [nowMs] = useState(() => Date.now());

  function startEdit() {
    setDate(examAt ? istanbulYmd(examAt) : "");
    setTime(examAt ? istanbulTimeInput(examAt) : "");
    setFieldError(null);
    setEditing(true);
  }

  async function save() {
    if (!date || !time) {
      setFieldError("Tarih ve saat girin.");
      return;
    }
    setSaving(true);
    setFieldError(null);
    try {
      await onSave(`${date}T${time}`);
      setEditing(false);
    } catch (err) {
      setFieldError(err instanceof Error ? err.message : "Kaydedilemedi.");
    } finally {
      setSaving(false);
    }
  }

  const stop = {
    onPointerDown: (event: { stopPropagation: () => void }) =>
      event.stopPropagation(),
  };

  if (editable && (editing || !examAt)) {
    return (
      <div className="mt-2 space-y-1.5" {...stop}>
        <p className="text-[11px] font-semibold text-cyan-900">
          Muayene randevusu
        </p>
        <input
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
          aria-label="Muayene tarihi"
          className="min-h-9 w-full rounded-lg border border-cyan-300 bg-white px-2 text-xs"
        />
        <input
          type="time"
          value={time}
          step={300}
          onChange={(event) => setTime(event.target.value)}
          aria-label="Muayene saati"
          className="min-h-9 w-full rounded-lg border border-cyan-300 bg-white px-2 text-xs"
        />
        {fieldError ? (
          <p className="text-[11px] text-red-700" role="alert">
            {fieldError}
          </p>
        ) : null}
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving}
            className="inline-flex min-h-8 flex-1 items-center justify-center rounded-full bg-cyan-700 px-2 text-[11px] font-semibold text-white disabled:opacity-60"
          >
            {saving ? "…" : "Kaydet"}
          </button>
          {editing && examAt ? (
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="inline-flex min-h-8 flex-1 items-center justify-center rounded-full border border-[#123524]/15 bg-white px-2 text-[11px] font-semibold text-[#466254]"
            >
              Vazgeç
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  if (!examAt) return null;

  const past = new Date(examAt).getTime() < nowMs;
  const today = istanbulYmd(examAt) === istanbulYmd();
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5" {...stop}>
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
          today ? "bg-cyan-700 text-white" : "bg-cyan-100 text-cyan-900"
        }`}
      >
        <CalendarClock className="h-3 w-3 shrink-0" aria-hidden />
        {today ? "Bugün " : ""}
        {formatExamAt(examAt)}
      </span>
      {editable ? (
        <button
          type="button"
          onClick={startEdit}
          className="text-[11px] font-semibold text-cyan-800 underline underline-offset-2"
        >
          Değiştir
        </button>
      ) : null}
      {editable && past && !today ? (
        <p className="w-full text-[11px] text-orange-800">
          Tarih geçti, sonucu işaretleyin.
        </p>
      ) : null}
    </div>
  );
}

/**
 * Salt genel bakış. Masaüstünde 9 kolonlu kanban (sürükle-bırak; dar
 * ekranda yatay kaydırma), muayene aşamaları çerçeveli "Muayene" grubunda;
 * mobilde aynı durumlar tek akışta yapışkan başlıklarla alt alta;
 * durum kartın içindeki menüden değişir.
 */
export function LeadPipelineBoard({
  leads: initialLeads,
  archivedView = false,
}: {
  leads: PipelineLead[];
  archivedView?: boolean;
}) {
  const [leads, setLeads] = useState(initialLeads);
  const [dragId, setDragId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const initialLeadsRef = useRef(initialLeads);
  initialLeadsRef.current = initialLeads;
  const snapshotKey = leadsSnapshotKey(initialLeads);

  useEffect(() => {
    setLeads(initialLeadsRef.current);
  }, [snapshotKey]);

  const byStatus = useMemo(() => {
    const map = Object.fromEntries(
      LEAD_STATUSES.map((key) => [key, [] as PipelineLead[]]),
    ) as Record<LeadPipelineStatus, PipelineLead[]>;
    for (const row of leads) {
      map[asLeadStatus(row.status)].push(row);
    }
    for (const key of LEAD_STATUSES) {
      map[key].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
    }
    // Randevulu: en yakın muayene üstte, tarihi girilmemişler en altta.
    map.muayene_randevulu.sort((a, b) => {
      const ta = examTime(a);
      const tb = examTime(b);
      if (ta === null && tb === null) return 0;
      if (ta === null) return 1;
      if (tb === null) return -1;
      return ta - tb;
    });
    return map;
  }, [leads]);

  /** "Ulaşılamadı, tekrar ara" — durumu değiştirmez, yalnızca takip işareti. */
  function toggleFollowup(leadId: string, next: boolean) {
    const prev = leads.find((row) => row.id === leadId);
    if (!prev) return;

    setLeads((rows) =>
      rows.map((row) =>
        row.id === leadId ? { ...row, needs_followup: next } : row,
      ),
    );
    setError(null);

    startTransition(() => {
      void setLeadStatus(leadId, "arandi", { needsFollowup: next }).catch(
        (err: unknown) => {
          setLeads((rows) =>
            rows.map((row) =>
              row.id === leadId
                ? { ...row, needs_followup: prev.needs_followup }
                : row,
            ),
          );
          setError(
            err instanceof Error
              ? err.message
              : "Takip işareti güncellenemedi.",
          );
        },
      );
    });
  }

  function moveLead(leadId: string, next: LeadPipelineStatus) {
    const prev = leads.find((row) => row.id === leadId);
    if (!prev) return;
    const prevStatus = asLeadStatus(prev.status);
    if (prevStatus === next) return;

    setLeads((rows) =>
      rows.map((row) =>
        row.id === leadId
          ? {
              ...row,
              status: next,
              needs_followup: next === "arandi" ? row.needs_followup : false,
            }
          : row,
      ),
    );
    setError(null);

    startTransition(() => {
      void setLeadStatus(leadId, next).catch((err: unknown) => {
        setLeads((rows) =>
          rows.map((row) =>
            row.id === leadId
              ? {
                  ...row,
                  status: prev.status,
                  needs_followup: prev.needs_followup,
                }
              : row,
          ),
        );
        setError(err instanceof Error ? err.message : "Durum güncellenemedi.");
      });
    });
  }

  async function saveExamAt(leadId: string, value: string | null) {
    const examAt = await setLeadExamAt(leadId, value);
    setLeads((rows) =>
      rows.map((row) =>
        row.id === leadId ? { ...row, exam_at: examAt } : row,
      ),
    );
  }

  function toggleArchived(leadId: string) {
    const prev = leads;
    setLeads((rows) => rows.filter((row) => row.id !== leadId));
    setError(null);

    startTransition(() => {
      void setLeadArchived(leadId, !archivedView).catch((err: unknown) => {
        setLeads(prev);
        setError(
          err instanceof Error
            ? err.message
            : archivedView
              ? "Hasta panoya alınamadı."
              : "Hasta arşivlenemedi.",
        );
      });
    });
  }

  return (
    <div className="space-y-3">
      {archivedView ? (
        <p className="text-sm text-[#466254]">
          Arşiv. Kartı kolonlar arasında sürükleyebilir, panoya geri
          alabilirsiniz.
        </p>
      ) : (
        <p className="text-sm text-[#466254]">
          Genel bakış. Telefonda karttaki durum menüsünü kullanın; masaüstünde
          kartı kolonlar arasında sürükleyin. Muayene randevusu verilen hastayı
          &ldquo;Muayene randevulu&rdquo;ya taşıyıp tarih ve saatini girin;
          muayeneden sonra sonucuna göre yandaki kolona alın. Günlük takip için{" "}
          <Link href="/admin/messages" className="font-semibold text-[#0b6b45]">
            WhatsApp
          </Link>
          .
        </p>
      )}
      {error ? (
        <p className="text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}

      {leads.length === 0 ? (
        <p className="rounded-2xl border border-[#123524]/10 bg-white px-5 py-10 text-center text-sm text-[#466254]">
          {archivedView
            ? "Arşivde hasta yok. Aktif panodaki bir karttan Arşivle’ye basın."
            : "Panoda hasta yok. Yeni hasta ekleyin; talep oluştukça buraya düşer."}
        </p>
      ) : null}

      <div className="flex flex-col gap-2.5 xl:flex-row xl:items-stretch xl:gap-3 xl:overflow-x-auto xl:pb-2">
        {LEAD_STATUS_GROUPS.map((group) => (
          <div
            key={group.statuses[0]}
            className={`flex flex-col gap-2 ${GROUP_FLEX[group.statuses.length] ?? ""} ${
              group.label
                ? "rounded-3xl border-2 border-dashed border-blue-300 bg-white/70 p-2"
                : ""
            }`}
          >
            {group.label ? (
              <p className="flex items-center gap-1.5 px-1 text-xs font-bold uppercase tracking-wide text-blue-900">
                <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                {group.label}
              </p>
            ) : null}
            <div className="flex flex-1 flex-col gap-2.5 xl:flex-row xl:gap-3">
              {group.statuses.map((column) => {
                const rows = byStatus[column];
                const empty = rows.length === 0;
                return (
                  <section
                    key={column}
                    aria-label={LEAD_STATUS_LABEL[column]}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => {
                      event.preventDefault();
                      const id =
                        dragId ?? event.dataTransfer.getData("text/lead-id");
                      if (id) moveLead(id, column);
                      setDragId(null);
                    }}
                    className={`flex flex-col rounded-2xl border xl:min-h-[240px] xl:min-w-[11rem] xl:flex-1 xl:basis-0 ${LEAD_STATUS_SURFACE[column]}`}
                  >
                    {/* Başlık bloğun koyu tonu; mobilde yapışkan, kaydırırken hangi
                  aşamada olduğunuz üstte kalır. */}
                    <header
                      className={`sticky top-14 z-10 flex items-center justify-between gap-2 px-3 py-2.5 lg:top-0 xl:static ${
                        LEAD_STATUS_TONE[column]
                      } ${
                        empty
                          ? "rounded-2xl xl:rounded-b-none"
                          : "rounded-t-2xl"
                      }`}
                    >
                      <span className="truncate text-xs font-semibold">
                        {LEAD_STATUS_LABEL[column]}
                      </span>
                      <span className="shrink-0 text-xs font-semibold tabular-nums opacity-70">
                        {empty ? (
                          <>
                            <span className="xl:hidden">Boş</span>
                            <span className="hidden xl:inline">0</span>
                          </>
                        ) : (
                          rows.length
                        )}
                      </span>
                    </header>

                    {empty ? (
                      <p className="hidden flex-1 items-center justify-center px-2 py-6 text-center text-xs text-[#466254] xl:flex">
                        Boş
                      </p>
                    ) : (
                      <ul className="grid flex-1 gap-2 p-2 sm:grid-cols-2 lg:grid-cols-3 xl:flex xl:flex-col">
                        {rows.map((row) => (
                          <li key={row.id}>
                            <article
                              draggable
                              onDragStart={(event) => {
                                if (isInteractiveDragTarget(event.target)) {
                                  event.preventDefault();
                                  return;
                                }
                                setDragId(row.id);
                                event.dataTransfer.setData(
                                  "text/lead-id",
                                  row.id,
                                );
                                event.dataTransfer.effectAllowed = "move";
                              }}
                              onDragEnd={() => setDragId(null)}
                              className={`rounded-xl border border-[#0b6b45] bg-white px-3 py-2.5 shadow-sm xl:cursor-grab xl:active:cursor-grabbing ${
                                dragId === row.id ? "opacity-50" : ""
                              }`}
                            >
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                <p className="min-w-0 truncate text-sm font-semibold text-[#123524]">
                                  {row.contact_name || "İsimsiz"}
                                </p>
                                {row.had_surgery &&
                                column !== "ameliyat_edildi" ? (
                                  <span
                                    className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${LEAD_STATUS_TONE.ameliyat_edildi}`}
                                  >
                                    {LEAD_STATUS_LABEL.ameliyat_edildi}
                                  </span>
                                ) : null}
                                {column === "arandi" && row.needs_followup ? (
                                  <span className="inline-flex rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-semibold text-orange-900">
                                    Tekrar ara
                                  </span>
                                ) : null}
                              </div>
                              <p className="mt-0.5 text-xs text-[#466254]">
                                {row.phone || "—"}
                              </p>
                              {isExamLeadStatus(column) ? (
                                <ExamDateField
                                  examAt={row.exam_at}
                                  editable={column === "muayene_randevulu"}
                                  onSave={(value) => saveExamAt(row.id, value)}
                                />
                              ) : null}
                              <label
                                className="mt-2 block xl:hidden"
                                onPointerDown={(event) =>
                                  event.stopPropagation()
                                }
                              >
                                <span className="sr-only">Durumu değiştir</span>
                                <select
                                  value={asLeadStatus(row.status)}
                                  onChange={(event) =>
                                    moveLead(
                                      row.id,
                                      event.target.value as LeadPipelineStatus,
                                    )
                                  }
                                  className="min-h-10 w-full rounded-lg border border-[#0b6b45] bg-white px-2 text-xs font-semibold text-[#0b6b45]"
                                >
                                  {LEAD_STATUS_GROUPS.map((group) => {
                                    const options = group.statuses.map(
                                      (status) => (
                                        <option key={status} value={status}>
                                          {LEAD_STATUS_LABEL[status]}
                                        </option>
                                      ),
                                    );
                                    return group.label ? (
                                      <optgroup
                                        key={group.label}
                                        label={group.label}
                                      >
                                        {options}
                                      </optgroup>
                                    ) : (
                                      options
                                    );
                                  })}
                                </select>
                              </label>
                              {column === "arandi" ? (
                                <label
                                  className="mt-2 flex min-h-9 items-center gap-1.5 text-[11px] text-[#466254] xl:min-h-0"
                                  onPointerDown={(event) =>
                                    event.stopPropagation()
                                  }
                                >
                                  <input
                                    type="checkbox"
                                    checked={Boolean(row.needs_followup)}
                                    onChange={(event) =>
                                      toggleFollowup(
                                        row.id,
                                        event.target.checked,
                                      )
                                    }
                                    className="h-4 w-4 rounded border-[#123524]/30 accent-[#0b6b45]"
                                  />
                                  Ulaşılamadı, tekrar ara
                                </label>
                              ) : null}
                              <div className="mt-2 flex gap-2 xl:gap-1.5">
                                <Link
                                  href={`/admin/messages?lead=${row.id}`}
                                  className={CARD_LINK_PRIMARY}
                                >
                                  WhatsApp
                                </Link>
                                <Link
                                  href={`/admin/leads/${row.id}`}
                                  className={CARD_LINK_SECONDARY}
                                >
                                  Kart
                                </Link>
                              </div>
                              <button
                                type="button"
                                onPointerDown={(event) =>
                                  event.stopPropagation()
                                }
                                onClick={() => toggleArchived(row.id)}
                                className={`${CARD_LINK_ARCHIVE} mt-1.5 w-full gap-1`}
                              >
                                {archivedView ? (
                                  <Undo2
                                    className="h-3.5 w-3.5 shrink-0"
                                    aria-hidden
                                  />
                                ) : (
                                  <Archive
                                    className="h-3.5 w-3.5 shrink-0"
                                    aria-hidden
                                  />
                                )}
                                {archivedView ? "Panoya al" : "Arşivle"}
                              </button>
                            </article>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
