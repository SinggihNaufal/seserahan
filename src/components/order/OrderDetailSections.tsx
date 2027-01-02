import { ExternalLink } from "lucide-react";
import {
  formatDateId,
  formatRupiah,
  getOrderProgressIndex,
  getOrderProgressSteps,
  type OrderDetailSummary,
  type OrderInvitationDetails,
  type OrderServiceScope,
} from "@/lib/domain/orders";
import type { OrderItem, OrderStatus } from "@/types/database";

export function OrderProgressStrip({
  status,
  scope,
}: {
  status: OrderStatus;
  scope: OrderServiceScope;
}) {
  if (status === "cancelled") {
    return (
      <p className="text-xs font-medium text-danger-ink">
        Pesanan ini telah dibatalkan.
      </p>
    );
  }

  const steps = getOrderProgressSteps(scope);
  const progressIndex = getOrderProgressIndex(status);

  return (
    <ol aria-label="Progres pesanan" className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
      {steps.map((label, idx) => {
        const active = idx <= progressIndex;
        const current = idx === progressIndex;
        return (
          <li key={label} className="space-y-1">
            <div
              className={`h-1.5 rounded-full transition-colors ${
                active ? "bg-deep-sage" : "bg-surface-subtle"
              }`}
            />
            <p
              className={`text-[11px] leading-tight ${
                current
                  ? "font-semibold text-charcoal"
                  : active
                    ? "font-medium text-deep-sage"
                    : "text-muted"
              }`}
            >
              {label}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

export function OrderItemsList({
  items,
  total,
  damageFee = 0,
  revisionFee = 0,
  paidRevisionCount = 0,
  unpaidRevisionFee = 0,
  totalLabel = "Total Pesanan",
}: {
  items: OrderItem[];
  total: number;
  damageFee?: number;
  revisionFee?: number;
  paidRevisionCount?: number;
  unpaidRevisionFee?: number;
  totalLabel?: string;
}) {
  const grandTotal = total + Math.max(0, revisionFee);

  return (
    <div className="space-y-4">
      <div className="divide-y divide-border">
        {items.map((item) => {
          const isDigital = item.product_type_snapshot === "undangan_digital";
          return (
            <div
              key={item.id}
              className="flex items-start justify-between gap-4 py-2.5 first:pt-0 last:pb-0"
            >
              <div className="min-w-0">
                <p className="font-semibold text-charcoal">{item.product_name_snapshot}</p>
                <p className="mt-0.5 text-xs text-muted">
                  {isDigital ? "Undangan Digital" : "Hias & Sewa"} ·{" "}
                  {item.variant_name_snapshot} · {item.quantity} x{" "}
                  {formatRupiah(Number(item.unit_price))}
                </p>
              </div>
              <p className="shrink-0 text-sm font-semibold tabular-nums text-charcoal">
                {formatRupiah(Number(item.line_total))}
              </p>
            </div>
          );
        })}

        {revisionFee > 0 ? (
          <div className="flex items-start justify-between gap-4 py-2.5">
            <div className="min-w-0">
              <p className="font-semibold text-charcoal">Biaya Revisi Tambahan</p>
              <p className="mt-0.5 text-xs text-muted">
                {paidRevisionCount > 0
                  ? `${paidRevisionCount}x revisi berbayar · Lunas`
                  : "Revisi berbayar · Lunas"}
              </p>
            </div>
            <p className="shrink-0 text-sm font-semibold tabular-nums text-charcoal">
              {formatRupiah(revisionFee)}
            </p>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-border pt-3.5">
        <span className="text-sm font-semibold text-charcoal">{totalLabel}</span>
        <div className="text-right">
          <span className="text-lg font-semibold tabular-nums text-charcoal">
            {formatRupiah(grandTotal)}
          </span>
          {unpaidRevisionFee > 0 ? (
            <p className="mt-0.5 text-xs tabular-nums text-warning-ink">
              Tagihan revisi menunggu bayar: {formatRupiah(unpaidRevisionFee)}
            </p>
          ) : null}
          {damageFee > 0 ? (
            <p className="mt-0.5 text-xs tabular-nums text-danger-ink">
              Denda tercatat: {formatRupiah(damageFee)}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function OrderInvitationContent({
  invitation,
}: {
  invitation: OrderInvitationDetails;
}) {
  if (!invitation.hasAny) {
    return (
      <p className="text-sm text-muted">Belum ada data undangan tercatat untuk pesanan ini.</p>
    );
  }

  const hasSchedule = Boolean(
    invitation.akadDate ||
      invitation.akadTime ||
      invitation.resepsiDate ||
      invitation.resepsiTime
  );
  const hasLocation = Boolean(
    invitation.akadAddress ||
      invitation.akadMapsUrl ||
      invitation.resepsiAddress ||
      invitation.resepsiMapsUrl
  );
  const hasSplitLocation = Boolean(invitation.resepsiAddress || invitation.resepsiMapsUrl);
  const hasExtras = Boolean(
    invitation.loveStory || invitation.giftBankName || invitation.giftInfo
  );
  const validAkadMapsUrl = /^https?:\/\//i.test(invitation.akadMapsUrl);
  const validResepsiMapsUrl = /^https?:\/\//i.test(invitation.resepsiMapsUrl);

  return (
    <div className="space-y-4 text-sm">
      <div className="space-y-2.5">
        <h3 className="text-[11px] font-semibold tracking-[0.12em] text-deep-sage uppercase">
          Data Mempelai
        </h3>
        <dl className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="text-xs text-muted">Mempelai Pria</dt>
            <dd className="mt-0.5 font-medium text-charcoal">
              {invitation.groomName || "Belum diisi"}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-muted">Mempelai Wanita</dt>
            <dd className="mt-0.5 font-medium text-charcoal">
              {invitation.brideName || "Belum diisi"}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-muted">Orang Tua Pria</dt>
            <dd className="mt-0.5 font-medium text-charcoal">
              {invitation.groomParents || "Belum diisi"}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-muted">Orang Tua Wanita</dt>
            <dd className="mt-0.5 font-medium text-charcoal">
              {invitation.brideParents || "Belum diisi"}
            </dd>
          </div>
          {invitation.groomInstagram || invitation.brideInstagram ? (
            <>
              <div className="min-w-0">
                <dt className="text-xs text-muted">Instagram Pria</dt>
                <dd className="mt-0.5 font-medium text-charcoal">
                  {invitation.groomInstagram || "-"}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-muted">Instagram Wanita</dt>
                <dd className="mt-0.5 font-medium text-charcoal">
                  {invitation.brideInstagram || "-"}
                </dd>
              </div>
            </>
          ) : null}
        </dl>
      </div>

      {hasSchedule ? (
        <div className="space-y-2.5 border-t border-border pt-3.5">
          <h3 className="text-[11px] font-semibold tracking-[0.12em] text-deep-sage uppercase">
            Jadwal Acara
          </h3>
          <dl className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="min-w-0">
              <dt className="text-xs text-muted">Tanggal Akad Nikah</dt>
              <dd className="mt-0.5 font-medium text-charcoal">
                {invitation.akadDate ? formatDateId(invitation.akadDate) : "Belum diisi"}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-muted">Jam Akad Nikah</dt>
              <dd className="mt-0.5 font-medium text-charcoal">
                {invitation.akadTime || "Belum diisi"}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-muted">Tanggal Resepsi Pernikahan</dt>
              <dd className="mt-0.5 font-medium text-charcoal">
                {invitation.resepsiDate ? formatDateId(invitation.resepsiDate) : "Belum diisi"}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-muted">Jam Resepsi Pernikahan</dt>
              <dd className="mt-0.5 font-medium text-charcoal">
                {invitation.resepsiTime || "Belum diisi"}
              </dd>
            </div>
          </dl>
        </div>
      ) : null}

      {hasLocation ? (
        <div className="space-y-2.5 border-t border-border pt-3.5">
          <h3 className="text-[11px] font-semibold tracking-[0.12em] text-deep-sage uppercase">
            Lokasi Acara
          </h3>
          {hasSplitLocation ? (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="min-w-0 space-y-2.5 rounded-[10px] border border-border/80 bg-ivory/40 p-3.5">
                <p className="text-xs font-semibold text-charcoal">Lokasi Akad Nikah</p>
                <dl className="space-y-2">
                  <div className="min-w-0">
                    <dt className="text-xs text-muted">Alamat</dt>
                    <dd className="mt-0.5 whitespace-pre-line break-words leading-relaxed text-charcoal">
                      {invitation.akadAddress || "Belum diisi"}
                    </dd>
                  </div>
                  {validAkadMapsUrl ? (
                    <div className="min-w-0">
                      <dt className="sr-only">Tautan Google Maps Akad Nikah</dt>
                      <dd>
                        <a
                          href={invitation.akadMapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-medium text-deep-sage underline underline-offset-4 hover:opacity-80 sm:min-h-[32px]"
                        >
                          Buka Google Maps Akad Nikah
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </div>
              <div className="min-w-0 space-y-2.5 rounded-[10px] border border-border/80 bg-ivory/40 p-3.5">
                <p className="text-xs font-semibold text-charcoal">Lokasi Resepsi Pernikahan</p>
                <dl className="space-y-2">
                  <div className="min-w-0">
                    <dt className="text-xs text-muted">Alamat</dt>
                    <dd className="mt-0.5 whitespace-pre-line break-words leading-relaxed text-charcoal">
                      {invitation.resepsiAddress || "Belum diisi"}
                    </dd>
                  </div>
                  {validResepsiMapsUrl ? (
                    <div className="min-w-0">
                      <dt className="sr-only">Tautan Google Maps Resepsi</dt>
                      <dd>
                        <a
                          href={invitation.resepsiMapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-medium text-deep-sage underline underline-offset-4 hover:opacity-80 sm:min-h-[32px]"
                        >
                          Buka Google Maps Resepsi
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </div>
            </div>
          ) : (
            <dl className="space-y-3">
              {invitation.akadAddress ? (
                <div className="min-w-0">
                  <dt className="text-xs text-muted">Alamat Lokasi Acara</dt>
                  <dd className="mt-0.5 whitespace-pre-line break-words leading-relaxed text-charcoal">
                    {invitation.akadAddress}
                  </dd>
                </div>
              ) : null}
              {validAkadMapsUrl ? (
                <div className="min-w-0">
                  <dt className="text-xs text-muted">Tautan Google Maps</dt>
                  <dd className="mt-0.5">
                    <a
                      href={invitation.akadMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-medium text-deep-sage underline underline-offset-4 hover:opacity-80 sm:min-h-[32px]"
                    >
                      Buka Lokasi Google Maps
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </dd>
                </div>
              ) : null}
            </dl>
          )}
        </div>
      ) : null}

      {hasExtras ? (
        <div className="space-y-2.5 border-t border-border pt-3.5">
          <h3 className="text-[11px] font-semibold tracking-[0.12em] text-deep-sage uppercase">
            Detail Tambahan
          </h3>
          <dl className="grid grid-cols-1 gap-3.5">
            {invitation.loveStory ? (
              <div className="min-w-0">
                <dt className="text-xs text-muted">Teks Pembuka / Kisah Singkat</dt>
                <dd className="mt-0.5 whitespace-pre-line break-words leading-relaxed text-charcoal">
                  {invitation.loveStory}
                </dd>
              </div>
            ) : null}
            {invitation.giftBankName ? (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div className="min-w-0">
                  <dt className="text-xs text-muted">Bank / E-Wallet (Amplop Digital)</dt>
                  <dd className="mt-0.5 font-medium text-charcoal">{invitation.giftBankName}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-xs text-muted">No. Rekening / Atas Nama</dt>
                  <dd className="mt-0.5 whitespace-pre-line break-words font-medium text-charcoal">
                    {invitation.giftInfo || "-"}
                  </dd>
                </div>
              </div>
            ) : invitation.giftInfo ? (
              <div className="min-w-0">
                <dt className="text-xs text-muted">Amplop Digital / Rekening</dt>
                <dd className="mt-0.5 whitespace-pre-line break-words leading-relaxed text-charcoal">
                  {invitation.giftInfo}
                </dd>
              </div>
            ) : null}
          </dl>
        </div>
      ) : null}
    </div>
  );
}

export function OrderExtraDetailsList({
  details,
}: {
  details: OrderDetailSummary["extraDetails"];
}) {
  if (details.length === 0) return null;

  return (
    <dl className="grid grid-cols-1 gap-3.5 border-t border-border pt-4 text-sm sm:grid-cols-2">
      {details.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-xs text-muted capitalize">{item.label}</dt>
          <dd className="mt-0.5 break-words font-medium text-charcoal">
            {item.isUrl ? (
              <a
                href={item.value}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-deep-sage underline underline-offset-4"
              >
                Buka tautan
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            ) : (
              item.value
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function OrderTermsContent({
  terms,
}: {
  terms: OrderDetailSummary["uniqueTerms"];
}) {
  if (terms.length === 0) return null;

  return (
    <div className="space-y-3 border-t border-border pt-4">
      {terms.map((entry) => (
        <div key={entry.type}>
          <h3 className="text-[11px] font-semibold tracking-[0.08em] text-deep-sage uppercase">
            {entry.label}
          </h3>
          <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-muted">
            {entry.text}
          </p>
        </div>
      ))}
    </div>
  );
}
