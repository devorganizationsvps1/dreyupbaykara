import Link from "next/link";
import { formatDateTimeTr } from "@/lib/date/tr";
import type { MetaSyncAccountStatus } from "@/lib/marketing/admin-stats";

/** Cron gece çalışır; 2 günden eski başarılı senkron = cron durmuş olabilir. */
const STALE_MS = 48 * 60 * 60 * 1000;

type Problem = {
  account: MetaSyncAccountStatus;
  kind: "error" | "inactive" | "stale";
};

function accountProblem(account: MetaSyncAccountStatus): Problem | null {
  const okAt = account.lastSyncOkAt ? Date.parse(account.lastSyncOkAt) : null;
  const errAt = account.lastSyncErrorAt
    ? Date.parse(account.lastSyncErrorAt)
    : null;

  if (account.lastSyncError && (okAt === null || (errAt ?? 0) >= okAt)) {
    return { account, kind: "error" };
  }
  if (!account.isActive || !account.hasToken) {
    return { account, kind: "inactive" };
  }
  if (okAt !== null && Date.now() - okAt > STALE_MS) {
    return { account, kind: "stale" };
  }
  return null;
}

function accountLabel(account: MetaSyncAccountStatus): string {
  return account.displayName || `act_${account.externalAccountId}`;
}

export function MarketingMetaSyncAlert({
  accounts,
}: {
  accounts: MetaSyncAccountStatus[] | null;
}) {
  if (!accounts?.length) return null;
  const problems = accounts
    .map(accountProblem)
    .filter((p): p is Problem => p !== null);
  if (!problems.length) return null;

  const hasHardError = problems.some((p) => p.kind !== "stale");

  return (
    <div
      role="alert"
      className={
        hasHardError
          ? "rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-950"
          : "rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
      }
    >
      <p className="font-semibold">
        {hasHardError
          ? "Meta senkron hatası: yeni veri gelmiyor"
          : "Meta verisi güncel değil"}
      </p>
      <ul className="mt-2 space-y-2">
        {problems.map(({ account, kind }) => (
          <li key={account.externalAccountId}>
            <span className="font-medium">{accountLabel(account)}</span>
            {kind === "error" ? (
              <>
                {account.lastSyncErrorAt
                  ? ` · ${formatDateTimeTr(account.lastSyncErrorAt)}`
                  : null}
                <span className="mt-0.5 block break-words font-mono text-xs opacity-80">
                  {account.lastSyncError}
                </span>
              </>
            ) : kind === "inactive" ? (
              " · hesap pasif veya token yok"
            ) : (
              ` · son başarılı senkron ${formatDateTimeTr(account.lastSyncOkAt!)}`
            )}
            {account.lastSyncOkAt && kind === "error" ? (
              <span className="block text-xs opacity-70">
                Son başarılı senkron: {formatDateTimeTr(account.lastSyncOkAt)}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs opacity-80">
        Token süresi dolduysa sunucudaki <code>META_ACCESS_TOKEN</code>&apos;ı
        yenileyin (süresiz System User token önerilir) veya{" "}
        <Link href="/admin/marketing/connect" className="font-semibold underline">
          hesabı yeniden bağlayın
        </Link>
        . Panelde görünen rakamlar son başarılı senkrona kadardır.
      </p>
    </div>
  );
}
