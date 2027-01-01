"use client";

import { useActionState, useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import {
  createCartOrderAction,
  type CartCheckoutState,
} from "@/app/(protected)/keranjang/actions";
import { formatRupiah, isUnoptimizedImageUrl, summarizeCart } from "@/lib/domain/orders";
import type { CartItemWithProduct } from "@/types/database";

const initialState: CartCheckoutState = { status: "idle" };

interface CheckoutValues {
  customerName: string;
  customerPhone: string;
  rentalStartDate: string;
  returnDate: string;
  colorPreference: string;
  shippingAddress: string;
  groomName: string;
  groomParents: string;
  brideName: string;
  brideParents: string;
  akadDate: string;
  akadTime: string;
  resepsiDate: string;
  resepsiTime: string;
  eventAddress: string;
  mapsUrl: string;
  loveStory: string;
  giftInfo: string;
  customerNote: string;
  agreeTerms: boolean;
}

const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

function formatDatePreview(isoDate: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return dateFormatter.format(date);
}

const BAD_DATE_MESSAGE =
  "Format tanggal belum lengkap atau tidak valid. Pilih dari ikon kalender atau ketik 4 digit tahun (contoh: 2026).";

export function CartCheckoutForm({
  items,
  selectedItemIds,
  defaultName,
  defaultPhone,
  email,
}: {
  items: CartItemWithProduct[];
  selectedItemIds: string[];
  defaultName: string;
  defaultPhone: string;
  email: string;
}) {
  const [state, formAction, pending] = useActionState(createCartOrderAction, initialState);
  const [isSubmitting, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const summary = summarizeCart(items);

  const [values, setValues] = useState<CheckoutValues>({
    customerName: defaultName,
    customerPhone: defaultPhone,
    rentalStartDate: "",
    returnDate: "",
    colorPreference: "",
    shippingAddress: "",
    groomName: "",
    groomParents: "",
    brideName: "",
    brideParents: "",
    akadDate: "",
    akadTime: "",
    resepsiDate: "",
    resepsiTime: "",
    eventAddress: "",
    mapsUrl: "",
    loveStory: "",
    giftInfo: "",
    customerNote: "",
    agreeTerms: false,
  });

  const [localFieldErrors, setLocalFieldErrors] = useState<Record<string, string>>({});
  const [localMessage, setLocalMessage] = useState<string | null>(null);
  const [dismissedServerErrors, setDismissedServerErrors] = useState<Record<string, boolean>>({});
  const [optionalOpen, setOptionalOpen] = useState(false);

  function updateField<K extends keyof CheckoutValues>(key: K, value: CheckoutValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
    setLocalFieldErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setDismissedServerErrors((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  }

  function getFieldError(field: keyof CheckoutValues): string | undefined {
    if (localFieldErrors[field]) return localFieldErrors[field];
    if (!dismissedServerErrors[field] && state.fieldErrors?.[field]) {
      return state.fieldErrors[field];
    }
    return undefined;
  }

  function focusFieldByName(name: string) {
    const el = formRef.current?.querySelector<HTMLElement>(`[name="${name}"]`);
    if (!el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  useEffect(() => {
    if (state.status !== "error" || !state.fieldErrors) return;
    const firstKey = Object.keys(state.fieldErrors)[0];
    if (firstKey) focusFieldByName(firstKey);
  }, [state]);

  useEffect(() => {
    const firstLocalKey = Object.keys(localFieldErrors)[0];
    if (firstLocalKey) {
      focusFieldByName(firstLocalKey);
    }
  }, [localFieldErrors]);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const dateErrors: Record<string, string> = {};
    const dateInputs = e.currentTarget.querySelectorAll<HTMLInputElement>('input[type="date"]');
    for (const input of dateInputs) {
      if (input.validity.badInput && input.name) {
        dateErrors[input.name] = BAD_DATE_MESSAGE;
      }
    }

    if (Object.keys(dateErrors).length > 0) {
      setLocalFieldErrors(dateErrors);
      setLocalMessage("Periksa kembali format tanggal yang ditandai.");
      return;
    }

    setLocalFieldErrors({});
    setLocalMessage(null);
    setDismissedServerErrors({});

    const fd = new FormData();
    fd.set("selectedItemIds", selectedItemIds.join(","));
    fd.set("customerName", values.customerName);
    fd.set("customerPhone", values.customerPhone);
    fd.set("rentalStartDate", values.rentalStartDate);
    fd.set("returnDate", values.returnDate);
    fd.set("colorPreference", values.colorPreference);
    fd.set("shippingAddress", values.shippingAddress);
    fd.set("groomName", values.groomName);
    fd.set("groomParents", values.groomParents);
    fd.set("brideName", values.brideName);
    fd.set("brideParents", values.brideParents);
    fd.set("akadDate", values.akadDate);
    fd.set("akadTime", values.akadTime);
    fd.set("resepsiDate", values.resepsiDate);
    fd.set("resepsiTime", values.resepsiTime);
    fd.set("eventAddress", values.eventAddress);
    fd.set("mapsUrl", values.mapsUrl);
    fd.set("loveStory", values.loveStory);
    fd.set("giftInfo", values.giftInfo);
    fd.set("customerNote", values.customerNote);
    if (values.agreeTerms) {
      fd.set("agreeTerms", "on");
    }

    startTransition(() => {
      formAction(fd);
    });
  }

  const activeErrorBanner = localMessage ?? (state.status === "error" ? state.message : null);
  const activeErrorList: string[] = [];
  if (Object.keys(localFieldErrors).length > 0) {
    activeErrorList.push(...Object.values(localFieldErrors));
  } else if (state.status === "error" && state.fieldErrors) {
    for (const [key, msg] of Object.entries(state.fieldErrors)) {
      if (!dismissedServerErrors[key] && msg) activeErrorList.push(msg);
    }
  }

  const returnDatePreview = formatDatePreview(values.returnDate);
  const akadDatePreview = formatDatePreview(values.akadDate);
  const isPending = pending || isSubmitting;

  const customerNameError = getFieldError("customerName");
  const customerPhoneError = getFieldError("customerPhone");
  const rentalStartDateError = getFieldError("rentalStartDate");
  const returnDateError = getFieldError("returnDate");
  const shippingAddressError = getFieldError("shippingAddress");
  const groomNameError = getFieldError("groomName");
  const brideNameError = getFieldError("brideName");
  const akadDateError = getFieldError("akadDate");
  const resepsiDateError = getFieldError("resepsiDate");
  const eventAddressError = getFieldError("eventAddress");
  const mapsUrlError = getFieldError("mapsUrl");
  const agreeTermsError = getFieldError("agreeTerms");

  const showOptional = optionalOpen || Boolean(resepsiDateError);
  const filledOptionalCount = [
    values.groomParents,
    values.brideParents,
    values.resepsiDate,
    values.resepsiTime,
    values.loveStory,
    values.giftInfo,
  ].filter((v) => v.trim().length > 0).length;
  const digitalSectionNumber = summary.hasSeserahan ? "03" : "02";

  return (
    /* Explicit onSubmit + FormData prevents React 19 from resetting inputs on error. */
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      noValidate
      className="grid grid-cols-1 gap-6 lg:grid-cols-[1.35fr_0.65fr] lg:items-start"
    >
      <input type="hidden" name="selectedItemIds" value={selectedItemIds.join(",")} />

      <div className="space-y-5 rounded-[12px] border border-border bg-paper p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="editorial-heading text-2xl">
              <span className="mr-1.5 font-sans text-xs font-semibold tracking-[0.14em] text-clay">
                01
              </span>
              Data Pembeli
            </h2>
            <p className="mt-0.5 text-sm text-muted">
              Kontak utama untuk konfirmasi pesanan.
            </p>
          </div>
          <p className="text-xs text-muted">Tanda * wajib diisi.</p>
        </div>

        {activeErrorBanner ? (
          <div
            role="alert"
            className="rounded-xl border border-danger bg-danger-bg px-4 py-3 text-sm text-danger-ink"
          >
            <p className="font-medium">{activeErrorBanner}</p>
            {activeErrorList.length > 0 ? (
              <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
                {activeErrorList.map((msg, idx) => (
                  <li key={`${idx}-${msg}`}>{msg}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          <div>
            <label htmlFor="customerName" className="mb-1 block text-sm font-medium text-charcoal">
              Nama pembeli *
            </label>
            <input
              id="customerName"
              name="customerName"
              type="text"
              value={values.customerName}
              onChange={(e) => updateField("customerName", e.target.value)}
              autoComplete="name"
              placeholder="Nama lengkap Anda"
              aria-invalid={Boolean(customerNameError)}
              className={`form-field ${customerNameError ? "border-danger" : ""}`}
              required
            />
            {customerNameError ? (
              <p className="mt-1 text-xs text-danger-ink">{customerNameError}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="customerPhone" className="mb-1 block text-sm font-medium text-charcoal">
              Nomor WhatsApp aktif *
            </label>
            <input
              id="customerPhone"
              name="customerPhone"
              type="tel"
              inputMode="tel"
              value={values.customerPhone}
              onChange={(e) => updateField("customerPhone", e.target.value)}
              autoComplete="tel"
              placeholder="08xxxxxxxxxx"
              aria-invalid={Boolean(customerPhoneError)}
              className={`form-field ${customerPhoneError ? "border-danger" : ""}`}
              required
            />
            {customerPhoneError ? (
              <p className="mt-1 text-xs text-danger-ink">{customerPhoneError}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="customerEmail" className="mb-1 block text-sm font-medium text-charcoal">
              Email akun
            </label>
            <input id="customerEmail" type="email" value={email} disabled className="form-field" />
          </div>
        </div>

        {summary.hasSeserahan ? (
          <section className="space-y-3.5 border-t border-border pt-5">
            <div>
              <h2 className="editorial-heading text-2xl">
                <span className="mr-1.5 font-sans text-xs font-semibold tracking-[0.14em] text-clay">
                  02
                </span>
                Jadwal Hias &amp; Sewa Seserahan
              </h2>
              <p className="mt-0.5 text-sm text-muted">
                Tim Serah.in datang menghias langsung di lokasi Anda.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
              <div>
                <label
                  htmlFor="rentalStartDate"
                  className="mb-1 block text-sm font-medium text-charcoal"
                >
                  Tanggal hias di lokasi
                </label>
                <input
                  id="rentalStartDate"
                  name="rentalStartDate"
                  type="date"
                  min="2020-01-01"
                  max="2099-12-31"
                  value={values.rentalStartDate}
                  onChange={(e) => updateField("rentalStartDate", e.target.value)}
                  aria-invalid={Boolean(rentalStartDateError)}
                  className={`form-field ${rentalStartDateError ? "border-danger" : ""}`}
                />
                {rentalStartDateError ? (
                  <p className="mt-1 text-xs text-danger-ink">{rentalStartDateError}</p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="returnDate"
                  className="mb-1 block text-sm font-medium text-charcoal"
                >
                  Tanggal pengembalian *
                </label>
                <input
                  id="returnDate"
                  name="returnDate"
                  type="date"
                  min="2020-01-01"
                  max="2099-12-31"
                  value={values.returnDate}
                  onChange={(e) => updateField("returnDate", e.target.value)}
                  aria-invalid={Boolean(returnDateError)}
                  className={`form-field ${returnDateError ? "border-danger" : ""}`}
                  required
                />
                {returnDateError ? (
                  <p className="mt-1 text-xs text-danger-ink">{returnDateError}</p>
                ) : returnDatePreview ? (
                  <p className="mt-1 text-xs text-deep-sage">Terpilih: {returnDatePreview}</p>
                ) : (
                  <p className="mt-1 text-xs text-muted">Format kalender / 4 digit tahun.</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="colorPreference"
                  className="mb-1 block text-sm font-medium text-charcoal"
                >
                  Preferensi warna pita <span className="font-normal text-muted">(opsional)</span>
                </label>
                <input
                  id="colorPreference"
                  name="colorPreference"
                  type="text"
                  value={values.colorPreference}
                  onChange={(e) => updateField("colorPreference", e.target.value)}
                  placeholder="Contoh: putih, hijau sage"
                  className="form-field"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="shippingAddress"
                className="mb-1 block text-sm font-medium text-charcoal"
              >
                Alamat lengkap lokasi hias *
              </label>
              <textarea
                id="shippingAddress"
                name="shippingAddress"
                rows={2}
                value={values.shippingAddress}
                onChange={(e) => updateField("shippingAddress", e.target.value)}
                placeholder="Alamat lengkap rumah atau lokasi tempat tim datang menghias"
                aria-invalid={Boolean(shippingAddressError)}
                className={`form-field ${shippingAddressError ? "border-danger" : ""}`}
                required
              />
              {shippingAddressError ? (
                <p className="mt-1 text-xs text-danger-ink">{shippingAddressError}</p>
              ) : null}
            </div>
          </section>
        ) : null}

        {summary.hasDigital ? (
          <section className="space-y-3.5 border-t border-border pt-5">
            <div>
              <h2 className="editorial-heading text-2xl">
                <span className="mr-1.5 font-sans text-xs font-semibold tracking-[0.14em] text-clay">
                  {digitalSectionNumber}
                </span>
                Data Undangan Digital
              </h2>
              <p className="mt-0.5 text-sm text-muted">
                {summary.digitalUnits} undangan digital. Admin mengirim tautan website jadi melalui
                Detail Pesanan.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="groomName" className="mb-1 block text-sm font-medium text-charcoal">
                  Mempelai pria *
                </label>
                <input
                  id="groomName"
                  name="groomName"
                  type="text"
                  value={values.groomName}
                  onChange={(e) => updateField("groomName", e.target.value)}
                  placeholder="Nama lengkap mempelai pria"
                  aria-invalid={Boolean(groomNameError)}
                  className={`form-field ${groomNameError ? "border-danger" : ""}`}
                  required
                />
                {groomNameError ? (
                  <p className="mt-1 text-xs text-danger-ink">{groomNameError}</p>
                ) : null}
              </div>

              <div>
                <label htmlFor="brideName" className="mb-1 block text-sm font-medium text-charcoal">
                  Mempelai wanita *
                </label>
                <input
                  id="brideName"
                  name="brideName"
                  type="text"
                  value={values.brideName}
                  onChange={(e) => updateField("brideName", e.target.value)}
                  placeholder="Nama lengkap mempelai wanita"
                  aria-invalid={Boolean(brideNameError)}
                  className={`form-field ${brideNameError ? "border-danger" : ""}`}
                  required
                />
                {brideNameError ? (
                  <p className="mt-1 text-xs text-danger-ink">{brideNameError}</p>
                ) : null}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
              <div>
                <label htmlFor="akadDate" className="mb-1 block text-sm font-medium text-charcoal">
                  Tanggal akad / menikah *
                </label>
                <input
                  id="akadDate"
                  name="akadDate"
                  type="date"
                  min="2020-01-01"
                  max="2099-12-31"
                  value={values.akadDate}
                  onChange={(e) => updateField("akadDate", e.target.value)}
                  aria-invalid={Boolean(akadDateError)}
                  className={`form-field ${akadDateError ? "border-danger" : ""}`}
                  required
                />
                {akadDateError ? (
                  <p className="mt-1 text-xs text-danger-ink">{akadDateError}</p>
                ) : akadDatePreview ? (
                  <p className="mt-1 text-xs text-deep-sage">Terpilih: {akadDatePreview}</p>
                ) : (
                  <p className="mt-1 text-xs text-muted">Format kalender / 4 digit tahun.</p>
                )}
              </div>

              <div>
                <label htmlFor="akadTime" className="mb-1 block text-sm font-medium text-charcoal">
                  Jam akad <span className="font-normal text-muted">(opsional)</span>
                </label>
                <input
                  id="akadTime"
                  name="akadTime"
                  type="text"
                  value={values.akadTime}
                  onChange={(e) => updateField("akadTime", e.target.value)}
                  placeholder="08.00 - 10.00 WIB"
                  className="form-field"
                />
              </div>

              <div>
                <label htmlFor="mapsUrl" className="mb-1 block text-sm font-medium text-charcoal">
                  Tautan Google Maps *
                </label>
                <input
                  id="mapsUrl"
                  name="mapsUrl"
                  type="url"
                  inputMode="url"
                  value={values.mapsUrl}
                  onChange={(e) => updateField("mapsUrl", e.target.value)}
                  placeholder="https://maps.app.goo.gl/..."
                  aria-invalid={Boolean(mapsUrlError)}
                  className={`form-field ${mapsUrlError ? "border-danger" : ""}`}
                  required
                />
                {mapsUrlError ? (
                  <p className="mt-1 text-xs text-danger-ink">{mapsUrlError}</p>
                ) : null}
              </div>
            </div>

            <div>
              <label htmlFor="eventAddress" className="mb-1 block text-sm font-medium text-charcoal">
                Alamat lengkap lokasi acara *
              </label>
              <textarea
                id="eventAddress"
                name="eventAddress"
                rows={2}
                value={values.eventAddress}
                onChange={(e) => updateField("eventAddress", e.target.value)}
                placeholder="Nama gedung/rumah, jalan, kelurahan, kecamatan, kota"
                aria-invalid={Boolean(eventAddressError)}
                className={`form-field ${eventAddressError ? "border-danger" : ""}`}
                required
              />
              {eventAddressError ? (
                <p className="mt-1 text-xs text-danger-ink">{eventAddressError}</p>
              ) : null}
            </div>

            <div className="rounded-[10px] border border-border bg-ivory/70 px-4 py-3">
              <button
                type="button"
                onClick={() => setOptionalOpen((v) => !v)}
                aria-expanded={showOptional}
                aria-controls="checkout-digital-optional"
                className="flex w-full items-center justify-between gap-3 text-left"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-charcoal">
                    Detail tambahan undangan (opsional)
                  </p>
                  <p className="text-xs text-muted">
                    Orang tua, resepsi, kisah singkat &amp; rekening amplop digital
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="status-badge bg-paper text-deep-sage">
                    {filledOptionalCount > 0 ? `${filledOptionalCount} terisi` : "Opsional"}
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-4 w-4 text-muted transition-transform duration-200 ${
                      showOptional ? "rotate-180" : ""
                    }`}
                  />
                </div>
              </button>

              <div
                id="checkout-digital-optional"
                className={showOptional ? "mt-3.5 grid grid-cols-1 gap-3.5 sm:grid-cols-2" : "hidden"}
              >
                <div>
                  <label
                    htmlFor="groomParents"
                    className="mb-1 block text-sm font-medium text-charcoal"
                  >
                    Nama orang tua pria
                  </label>
                  <input
                    id="groomParents"
                    name="groomParents"
                    type="text"
                    value={values.groomParents}
                    onChange={(e) => updateField("groomParents", e.target.value)}
                    placeholder="Putra dari Bapak ... & Ibu ..."
                    className="form-field"
                  />
                </div>

                <div>
                  <label
                    htmlFor="brideParents"
                    className="mb-1 block text-sm font-medium text-charcoal"
                  >
                    Nama orang tua wanita
                  </label>
                  <input
                    id="brideParents"
                    name="brideParents"
                    type="text"
                    value={values.brideParents}
                    onChange={(e) => updateField("brideParents", e.target.value)}
                    placeholder="Putri dari Bapak ... & Ibu ..."
                    className="form-field"
                  />
                </div>

                <div>
                  <label
                    htmlFor="resepsiDate"
                    className="mb-1 block text-sm font-medium text-charcoal"
                  >
                    Tanggal resepsi
                  </label>
                  <input
                    id="resepsiDate"
                    name="resepsiDate"
                    type="date"
                    min="2020-01-01"
                    max="2099-12-31"
                    value={values.resepsiDate}
                    onChange={(e) => updateField("resepsiDate", e.target.value)}
                    aria-invalid={Boolean(resepsiDateError)}
                    className={`form-field ${resepsiDateError ? "border-danger" : ""}`}
                  />
                  {resepsiDateError ? (
                    <p className="mt-1 text-xs text-danger-ink">{resepsiDateError}</p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="resepsiTime"
                    className="mb-1 block text-sm font-medium text-charcoal"
                  >
                    Jam resepsi
                  </label>
                  <input
                    id="resepsiTime"
                    name="resepsiTime"
                    type="text"
                    value={values.resepsiTime}
                    onChange={(e) => updateField("resepsiTime", e.target.value)}
                    placeholder="Contoh: 11.00 - 14.00 WIB"
                    className="form-field"
                  />
                </div>

                <div>
                  <label
                    htmlFor="loveStory"
                    className="mb-1 block text-sm font-medium text-charcoal"
                  >
                    Teks pembuka / kisah singkat
                  </label>
                  <textarea
                    id="loveStory"
                    name="loveStory"
                    rows={2}
                    value={values.loveStory}
                    onChange={(e) => updateField("loveStory", e.target.value)}
                    placeholder="Ayat, doa, atau kisah perkenalan singkat"
                    className="form-field"
                  />
                </div>

                <div>
                  <label
                    htmlFor="giftInfo"
                    className="mb-1 block text-sm font-medium text-charcoal"
                  >
                    Amplop digital / rekening
                  </label>
                  <textarea
                    id="giftInfo"
                    name="giftInfo"
                    rows={2}
                    value={values.giftInfo}
                    onChange={(e) => updateField("giftInfo", e.target.value)}
                    placeholder="Nama bank, no. rekening, atas nama"
                    className="form-field"
                  />
                </div>
              </div>
            </div>
          </section>
        ) : null}

        <div className="border-t border-border pt-4">
          <label htmlFor="customerNote" className="mb-1 block text-sm font-medium text-charcoal">
            Catatan tambahan <span className="font-normal text-muted">(opsional)</span>
          </label>
          <textarea
            id="customerNote"
            name="customerNote"
            rows={2}
            value={values.customerNote}
            onChange={(e) => updateField("customerNote", e.target.value)}
            placeholder="Catatan khusus untuk pesanan ini"
            className="form-field"
          />
        </div>
      </div>

      <aside className="space-y-4 rounded-[12px] border border-border bg-paper p-5 lg:sticky lg:top-24">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="editorial-heading text-2xl">Ringkasan Produk</h2>
          <Link
            href="/keranjang"
            className="inline-flex min-h-[44px] items-center px-1 text-xs font-medium text-deep-sage underline underline-offset-4 hover:text-charcoal"
          >
            Ubah
          </Link>
        </div>

        <div className="max-h-[260px] divide-y divide-border overflow-y-auto pr-1 text-sm">
          {items.map((item) => {
            const unitPrice = item.variant
              ? Number(item.variant.price)
              : Number(item.product.base_price);
            const isInvitation = item.product.product_type === "undangan_digital";
            const cover = item.product.cover_image;
            return (
              <div key={item.id} className="flex items-start gap-3 py-3 first:pt-0">
                <div className="relative h-[52px] w-[44px] shrink-0 overflow-hidden rounded-[6px] bg-surface-subtle">
                  {cover ? (
                    <Image
                      src={cover}
                      alt={item.product.name}
                      fill
                      sizes="44px"
                      unoptimized={isUnoptimizedImageUrl(cover)}
                      className="object-cover"
                    />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-charcoal">{item.product.name}</p>
                  <p className="text-xs text-muted">
                    {isInvitation ? "Undangan Digital" : "Sewa"} ·{" "}
                    {item.variant ? item.variant.name : "Paket Standar"} · {item.quantity} x{" "}
                    {formatRupiah(unitPrice)}
                  </p>
                </div>
                <span className="shrink-0 font-semibold tabular-nums text-charcoal">
                  {formatRupiah(unitPrice * item.quantity)}
                </span>
              </div>
            );
          })}
        </div>

        <dl className="space-y-1.5 border-t border-border pt-3.5 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Total produk</dt>
            <dd className="font-semibold text-charcoal">
              {summary.lineCount} produk ({summary.totalUnits} unit)
            </dd>
          </div>
          {summary.hasSeserahan ? (
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Hias dan sewa seserahan</dt>
              <dd className="text-charcoal">{summary.seserahanUnits} set</dd>
            </div>
          ) : null}
          {summary.hasDigital ? (
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Undangan digital</dt>
              <dd className="text-charcoal">{summary.digitalUnits} undangan</dd>
            </div>
          ) : null}
        </dl>

        <div className="flex items-center justify-between gap-2 border-t border-border pt-3.5">
          <span className="text-sm font-semibold text-charcoal">Total Akhir</span>
          <span className="text-2xl font-semibold tabular-nums text-charcoal">
            {formatRupiah(summary.subtotal)}
          </span>
        </div>

        {summary.hasSeserahan || summary.hasDigital ? (
          <div className="space-y-1 rounded-[10px] bg-ivory px-3.5 py-2.5 text-xs leading-relaxed text-muted">
            {summary.hasSeserahan ? (
              <p>
                Properti khusus sewa. Denda kerusakan Rp50.000/unit, keterlambatan
                Rp25.000/hari/set.
              </p>
            ) : null}
            {summary.hasDigital ? (
              <p>Hosting aktif maksimal 1 tahun dengan kuota revisi sesuai paket.</p>
            ) : null}
          </div>
        ) : null}

        <div>
          <label className="flex min-h-[44px] items-start gap-2.5 py-0.5 text-xs text-charcoal">
            <input
              type="checkbox"
              name="agreeTerms"
              checked={values.agreeTerms}
              onChange={(e) => updateField("agreeTerms", e.target.checked)}
              aria-invalid={Boolean(agreeTermsError)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded accent-deep-sage"
            />
            <span className="leading-snug text-muted">
              Saya menyetujui{" "}
              <Link
                href="/ketentuan"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-deep-sage underline underline-offset-4"
              >
                ketentuan hias dan sewa seserahan &amp; layanan undangan digital
              </Link>{" "}
              yang berlaku.
            </span>
          </label>
          {agreeTermsError ? (
            <p className="mt-1 text-xs text-danger-ink">{agreeTermsError}</p>
          ) : null}
        </div>

        <button type="submit" disabled={isPending} className="button-primary w-full">
          {isPending ? "Membuat pesanan..." : "Buat Pesanan"}
        </button>
      </aside>
    </form>
  );
}
