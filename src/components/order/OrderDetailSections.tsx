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
  totalLabel = "Total Pesanan",
}: {
  items: OrderItem[];
  total: number;
  damageFee?: number;
  totalLabel?: string;
}) {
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
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-border pt-3.5">
        <span className="text-sm font-semibold text-charcoal">{totalLabel}</span>
        <div className="text-right">
          <span className="text-lg font-semibold tabular-nums text-charcoal">
            {formatRupiah(total)}
          </span>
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
  if (!invitation.hasAny) return null;

  const hasSchedule = Boolean(
    invitation.akadDate ||
      invitation.akadTime ||
      invitation.resepsiDate ||
      invitation.resepsiTime ||
      invitation.eventAddress ||
      invitation.mapsUrl
  );
  const hasExtras = Boolean(invitation.loveStory || invitation.giftInfo);
  const validMapsUrl = /^https?:\/\//i.test(invitation.mapsUrl);

  return (
    <div className="space-y-4 text-sm">
      <dl className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        {invitation.groomName || invitation.groomParents ? (
          <div className="min-w-0">
            <dt className="text-xs text-muted">Mempelai Pria</dt>
            <dd className="mt-0.5 font-medium text-charcoal">
              {invitation.groomName || "Belum diisi"}
            </dd>
            {invitation.groomParents ? (
              <dd className="mt-0.5 text-xs text-muted">{invitation.groomParents}</dd>
            ) : null}
          </div>
        ) : null}

        {invitation.brideName || invitation.brideParents ? (
          <div className="min-w-0">
            <dt className="text-xs text-muted">Mempelai Wanita</dt>
            <dd className="mt-0.5 font-medium text-charcoal">
              {invitation.brideName || "Belum diisi"}
            </dd>
            {invitation.brideParents ? (
              <dd className="mt-0.5 text-xs text-muted">{invitation.brideParents}</dd>
            ) : null}
          </div>
        ) : null}
      </dl>

      {hasSchedule ? (
        <dl className="grid grid-cols-1 gap-3.5 border-t border-border pt-3.5 sm:grid-cols-2">
          {invitation.akadDate || invitation.akadTime ? (
            <div className="min-w-0">
              <dt className="text-xs text-muted">Akad</dt>
              {invitation.akadDate ? (
                <dd className="mt-0.5 font-medium text-charcoal">
                  {formatDateId(invitation.akadDate)}
                </dd>
              ) : null}
              {invitation.akadTime ? (
                <dd className="mt-0.5 text-xs text-muted">{invitation.akadTime}</dd>
              ) : null}
            </div>
          ) : null}

          {invitation.resepsiDate || invitation.resepsiTime ? (
            <div className="min-w-0">
              <dt className="text-xs text-muted">Resepsi</dt>
              {invitation.resepsiDate ? (
                <dd className="mt-0.5 font-medium text-charcoal">
                  {formatDateId(invitation.resepsiDate)}
                </dd>
              ) : null}
              {invitation.resepsiTime ? (
                <dd className="mt-0.5 text-xs text-muted">{invitation.resepsiTime}</dd>
              ) : null}
            </div>
          ) : null}

          {invitation.eventAddress ? (
            <div className="min-w-0 sm:col-span-2">
              <dt className="text-xs text-muted">Alamat Lokasi</dt>
              <dd className="mt-0.5 whitespace-pre-line leading-relaxed text-charcoal">
                {invitation.eventAddress}
              </dd>
              {validMapsUrl ? (
                <a
                  href={invitation.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex min-h-[32px] items-center gap-1.5 text-xs font-medium text-deep-sage underline underline-offset-4 hover:opacity-80"
                >
                  Buka Lokasi Google Maps
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              ) : null}
            </div>
          ) : validMapsUrl ? (
            <div className="min-w-0 sm:col-span-2">
              <dt className="text-xs text-muted">Lokasi Google Maps</dt>
              <dd className="mt-0.5">
                <a
                  href={invitation.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[32px] items-center gap-1.5 text-xs font-medium text-deep-sage underline underline-offset-4 hover:opacity-80"
                >
                  Buka Lokasi Google Maps
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      {hasExtras ? (
        <dl className="grid grid-cols-1 gap-3.5 border-t border-border pt-3.5">
          {invitation.loveStory ? (
            <div className="min-w-0">
              <dt className="text-xs text-muted">Teks Pembuka / Kisah</dt>
              <dd className="mt-0.5 whitespace-pre-line leading-relaxed text-charcoal">
                {invitation.loveStory}
              </dd>
            </div>
          ) : null}
          {invitation.giftInfo ? (
            <div className="min-w-0">
              <dt className="text-xs text-muted">Amplop Digital / Rekening</dt>
              <dd className="mt-0.5 whitespace-pre-line leading-relaxed text-charcoal">
                {invitation.giftInfo}
              </dd>
            </div>
          ) : null}
        </dl>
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
