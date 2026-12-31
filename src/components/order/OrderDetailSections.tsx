import { ChevronDown, ExternalLink } from "lucide-react";
import {
  formatDateId,
  formatRupiah,
  type OrderDetailSummary,
  type OrderInvitationDetails,
} from "@/lib/domain/orders";
import type { OrderItem } from "@/types/database";

export function OrderItemsCard({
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
  const totalUnits = items.reduce((sum, it) => sum + Number(it.quantity || 0), 0);

  return (
    <section className="rounded-[14px] border border-border bg-paper p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="eyebrow">Rincian Item</p>
          <h2 className="editorial-heading mt-1 text-2xl">Produk Dipesan</h2>
        </div>
        <span className="text-xs text-muted">
          {items.length} jenis · {totalUnits} unit
        </span>
      </div>

      <div className="mt-4 divide-y divide-border">
        {items.map((item) => {
          const isDigital = item.product_type_snapshot === "undangan_digital";
          return (
            <div
              key={item.id}
              className="flex items-start justify-between gap-4 py-3.5 first:pt-1"
            >
              <div className="min-w-0">
                <p className="font-semibold text-charcoal">{item.product_name_snapshot}</p>
                <p className="mt-0.5 text-sm text-muted">
                  {isDigital ? "Undangan Digital" : "Sewa Seserahan"} ·{" "}
                  {item.variant_name_snapshot} · {item.quantity} x{" "}
                  {formatRupiah(Number(item.unit_price))}
                </p>
              </div>
              <p className="shrink-0 font-semibold tabular-nums text-charcoal">
                {formatRupiah(Number(item.line_total))}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-2 flex flex-col gap-1 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-sm font-semibold text-charcoal">{totalLabel}</span>
        <div className="sm:text-right">
          <span className="text-xl font-semibold tabular-nums text-charcoal">
            {formatRupiah(total)}
          </span>
          {damageFee > 0 ? (
            <p className="mt-0.5 text-xs text-danger-ink tabular-nums">
              Denda tercatat: {formatRupiah(damageFee)}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function OrderInvitationCard({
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
    <section className="rounded-[14px] border border-border bg-paper p-5 sm:p-6">
      <p className="eyebrow">Undangan Digital</p>
      <h2 className="editorial-heading mt-1 text-2xl">Data Mempelai & Acara</h2>

      <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {invitation.groomName || invitation.groomParents ? (
          <div className="min-w-0">
            <dt className="text-xs text-muted">Mempelai Pria</dt>
            <dd className="mt-0.5 font-medium text-charcoal">
              {invitation.groomName || "Belum diisi"}
            </dd>
            {invitation.groomParents ? (
              <dd className="mt-0.5 text-sm text-muted">{invitation.groomParents}</dd>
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
              <dd className="mt-0.5 text-sm text-muted">{invitation.brideParents}</dd>
            ) : null}
          </div>
        ) : null}
      </dl>

      {hasSchedule ? (
        <dl className="mt-5 grid grid-cols-1 gap-4 border-t border-border pt-4 sm:grid-cols-2">
          {invitation.akadDate || invitation.akadTime ? (
            <div className="min-w-0">
              <dt className="text-xs text-muted">Akad</dt>
              {invitation.akadDate ? (
                <dd className="mt-0.5 font-medium text-charcoal">
                  {formatDateId(invitation.akadDate)}
                </dd>
              ) : null}
              {invitation.akadTime ? (
                <dd className="mt-0.5 text-sm text-muted">{invitation.akadTime}</dd>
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
                <dd className="mt-0.5 text-sm text-muted">{invitation.resepsiTime}</dd>
              ) : null}
            </div>
          ) : null}

          {invitation.eventAddress ? (
            <div className="min-w-0 sm:col-span-2">
              <dt className="text-xs text-muted">Alamat Lokasi</dt>
              <dd className="mt-0.5 whitespace-pre-line text-sm leading-relaxed text-charcoal">
                {invitation.eventAddress}
              </dd>
              {validMapsUrl ? (
                <a
                  href={invitation.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1.5 inline-flex min-h-[32px] items-center gap-1.5 text-sm font-medium text-deep-sage underline underline-offset-4 hover:opacity-80"
                >
                  Buka Lokasi Google Maps
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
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
                  className="inline-flex min-h-[32px] items-center gap-1.5 text-sm font-medium text-deep-sage underline underline-offset-4 hover:opacity-80"
                >
                  Buka Lokasi Google Maps
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      {hasExtras ? (
        <dl className="mt-5 grid grid-cols-1 gap-4 border-t border-border pt-4">
          {invitation.loveStory ? (
            <div className="min-w-0">
              <dt className="text-xs text-muted">Teks Pembuka / Kisah</dt>
              <dd className="mt-0.5 whitespace-pre-line text-sm leading-relaxed text-charcoal">
                {invitation.loveStory}
              </dd>
            </div>
          ) : null}
          {invitation.giftInfo ? (
            <div className="min-w-0">
              <dt className="text-xs text-muted">Amplop Digital / Rekening</dt>
              <dd className="mt-0.5 whitespace-pre-line text-sm leading-relaxed text-charcoal">
                {invitation.giftInfo}
              </dd>
            </div>
          ) : null}
        </dl>
      ) : null}
    </section>
  );
}

export function OrderExtraDetailsCard({
  details,
}: {
  details: OrderDetailSummary["extraDetails"];
}) {
  if (details.length === 0) return null;

  return (
    <section className="rounded-[14px] border border-border bg-paper p-5 sm:p-6">
      <h2 className="editorial-heading text-xl">Informasi Tambahan</h2>
      <dl className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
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
    </section>
  );
}

export function OrderTermsDisclosure({
  terms,
}: {
  terms: OrderDetailSummary["uniqueTerms"];
}) {
  if (terms.length === 0) return null;

  return (
    <details className="group rounded-[14px] border border-border bg-paper">
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 text-sm font-medium text-charcoal sm:px-6 [&::-webkit-details-marker]:hidden">
        <span>Lihat ketentuan layanan yang berlaku</span>
        <ChevronDown
          className="h-4 w-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <div className="space-y-4 border-t border-border px-5 py-4 sm:px-6">
        {terms.map((entry) => (
          <div key={entry.type}>
            <h3 className="text-xs font-semibold tracking-[0.08em] text-deep-sage uppercase">
              {entry.label}
            </h3>
            <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-muted">
              {entry.text}
            </p>
          </div>
        ))}
      </div>
    </details>
  );
}
