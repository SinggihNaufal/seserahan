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
  groomInstagram: string;
  brideName: string;
  brideParents: string;
  brideInstagram: string;
  akadDate: string;
  akadTime: string;
  resepsiDate: string;
  resepsiTime: string;
  akadAddress: string;
  akadMapsUrl: string;
  resepsiAddress: string;
  resepsiMapsUrl: string;
  loveStory: string;
  giftBankName: string;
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
    groomInstagram: "",
    brideName: "",
    brideParents: "",
    brideInstagram: "",
    akadDate: "",
    akadTime: "",
    resepsiDate: "",
    resepsiTime: "",
    akadAddress: "",
    akadMapsUrl: "",
    resepsiAddress: "",
    resepsiMapsUrl: "",
    loveStory: "",
    giftBankName: "",
    giftInfo: "",
    customerNote: "",
    agreeTerms: false,
  });

  const [localFieldErrors, setLocalFieldErrors] = useState<Record<string, string>>({});
  const [localMessage, setLocalMessage] = useState<string | null>(null);
  const [dismissedServerErrors, setDismissedServerErrors] = useState<Record<string, boolean>>({});
  const [optionalOpen, setOptionalOpen] = useState(false);
  const [sameLocation, setSameLocation] = useState(false);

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

  function handleSameLocationToggle(checked: boolean) {
    setSameLocation(checked);
    if (!checked) return;
    setValues((prev) => ({
      ...prev,
      resepsiAddress: prev.akadAddress,
      resepsiMapsUrl: prev.akadMapsUrl,
    }));
    setLocalFieldErrors((prev) => {
      if (!("resepsiAddress" in prev) && !("resepsiMapsUrl" in prev)) return prev;
      const next = { ...prev };
      delete next.resepsiAddress;
      delete next.resepsiMapsUrl;
      return next;
    });
    setDismissedServerErrors((prev) =>
      prev.resepsiAddress && prev.resepsiMapsUrl
        ? prev
        : { ...prev, resepsiAddress: true, resepsiMapsUrl: true }
    );
  }

  function updateAkadLocationField(field: "akadAddress" | "akadMapsUrl", value: string) {
    const mirrorField = field === "akadAddress" ? "resepsiAddress" : "resepsiMapsUrl";
    setValues((prev) =>
      sameLocation ? { ...prev, [field]: value, [mirrorField]: value } : { ...prev, [field]: value }
    );
    setLocalFieldErrors((prev) => {
      if (!(field in prev) && !(sameLocation && mirrorField in prev)) return prev;
      const next = { ...prev };
      delete next[field];
      if (sameLocation) delete next[mirrorField];
      return next;
    });
    setDismissedServerErrors((prev) => {
      if (prev[field] && (!sameLocation || prev[mirrorField])) return prev;
      return sameLocation
        ? { ...prev, [field]: true, [mirrorField]: true }
        : { ...prev, [field]: true };
    });
  }

  function updateResepsiLocationField(
    field: "resepsiAddress" | "resepsiMapsUrl",
    value: string
  ) {
    if (sameLocation) setSameLocation(false);
    updateField(field, value);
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
    fd.set("groomInstagram", values.groomInstagram);
    fd.set("brideName", values.brideName);
    fd.set("brideParents", values.brideParents);
    fd.set("brideInstagram", values.brideInstagram);
    fd.set("akadDate", values.akadDate);
    fd.set("akadTime", values.akadTime);
    fd.set("resepsiDate", values.resepsiDate);
    fd.set("resepsiTime", values.resepsiTime);
    fd.set("akadAddress", values.akadAddress);
    fd.set("akadMapsUrl", values.akadMapsUrl);
    fd.set("resepsiAddress", values.resepsiAddress);
    fd.set("resepsiMapsUrl", values.resepsiMapsUrl);
    fd.set("loveStory", values.loveStory);
    fd.set("giftBankName", values.giftBankName);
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
  const resepsiDatePreview = formatDatePreview(values.resepsiDate);
  const resepsiBeforeAkad = Boolean(
    values.akadDate && values.resepsiDate && values.resepsiDate < values.akadDate
  );
  const isPending = pending || isSubmitting;

  const customerNameError = getFieldError("customerName");
  const customerPhoneError = getFieldError("customerPhone");
  const rentalStartDateError = getFieldError("rentalStartDate");
  const returnDateError = getFieldError("returnDate");
  const shippingAddressError = getFieldError("shippingAddress");
  const groomNameError = getFieldError("groomName");
  const groomParentsError = getFieldError("groomParents");
  const brideNameError = getFieldError("brideName");
  const brideParentsError = getFieldError("brideParents");
  const akadDateError = getFieldError("akadDate");
  const akadTimeError = getFieldError("akadTime");
  const resepsiDateError = getFieldError("resepsiDate");
  const resepsiTimeError = getFieldError("resepsiTime");
  const akadAddressError = getFieldError("akadAddress");
  const akadMapsUrlError = getFieldError("akadMapsUrl");
  const resepsiAddressError = getFieldError("resepsiAddress");
  const resepsiMapsUrlError = getFieldError("resepsiMapsUrl");
  const agreeTermsError = getFieldError("agreeTerms");

  const showOptional = optionalOpen;
  const filledOptionalCount = [values.loveStory, values.giftBankName || values.giftInfo].filter(
    (v) => v.trim().length > 0
  ).length;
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
                Jadwal Hias dan Sewa Seserahan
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
          <section className="space-y-5 border-t border-border pt-5">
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

            <div className="space-y-3">
              <h3 className="text-[11px] font-semibold tracking-[0.12em] text-deep-sage uppercase">
                Data Mempelai
              </h3>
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

                <div>
                  <label
                    htmlFor="groomParents"
                    className="mb-1 block text-sm font-medium text-charcoal"
                  >
                    Nama orang tua pria *
                  </label>
                  <input
                    id="groomParents"
                    name="groomParents"
                    type="text"
                    value={values.groomParents}
                    onChange={(e) => updateField("groomParents", e.target.value)}
                    placeholder="Putra dari Bapak ... & Ibu ..."
                    aria-invalid={Boolean(groomParentsError)}
                    className={`form-field ${groomParentsError ? "border-danger" : ""}`}
                    required
                  />
                  {groomParentsError ? (
                    <p className="mt-1 text-xs text-danger-ink">{groomParentsError}</p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="brideParents"
                    className="mb-1 block text-sm font-medium text-charcoal"
                  >
                    Nama orang tua wanita *
                  </label>
                  <input
                    id="brideParents"
                    name="brideParents"
                    type="text"
                    value={values.brideParents}
                    onChange={(e) => updateField("brideParents", e.target.value)}
                    placeholder="Putri dari Bapak ... & Ibu ..."
                    aria-invalid={Boolean(brideParentsError)}
                    className={`form-field ${brideParentsError ? "border-danger" : ""}`}
                    required
                  />
                  {brideParentsError ? (
                    <p className="mt-1 text-xs text-danger-ink">{brideParentsError}</p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="groomInstagram"
                    className="mb-1 block text-sm font-medium text-charcoal"
                  >
                    Instagram mempelai pria{" "}
                    <span className="font-normal text-muted">(opsional)</span>
                  </label>
                  <input
                    id="groomInstagram"
                    name="groomInstagram"
                    type="text"
                    value={values.groomInstagram}
                    onChange={(e) => updateField("groomInstagram", e.target.value)}
                    placeholder="Contoh: @rafipratama"
                    maxLength={100}
                    className="form-field"
                  />
                </div>

                <div>
                  <label
                    htmlFor="brideInstagram"
                    className="mb-1 block text-sm font-medium text-charcoal"
                  >
                    Instagram mempelai wanita{" "}
                    <span className="font-normal text-muted">(opsional)</span>
                  </label>
                  <input
                    id="brideInstagram"
                    name="brideInstagram"
                    type="text"
                    value={values.brideInstagram}
                    onChange={(e) => updateField("brideInstagram", e.target.value)}
                    placeholder="Contoh: @nadiaputri"
                    maxLength={100}
                    className="form-field"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3 border-t border-border pt-4">
              <h3 className="text-[11px] font-semibold tracking-[0.12em] text-deep-sage uppercase">
                Jadwal Acara
              </h3>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="akadDate" className="mb-1 block text-sm font-medium text-charcoal">
                    Tanggal akad nikah *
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
                    Jam akad nikah *
                  </label>
                  <input
                    id="akadTime"
                    name="akadTime"
                    type="text"
                    value={values.akadTime}
                    onChange={(e) => updateField("akadTime", e.target.value)}
                    placeholder="Contoh: 08.00 - 10.00 WIB"
                    aria-invalid={Boolean(akadTimeError)}
                    className={`form-field ${akadTimeError ? "border-danger" : ""}`}
                    required
                  />
                  {akadTimeError ? (
                    <p className="mt-1 text-xs text-danger-ink">{akadTimeError}</p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="resepsiDate"
                    className="mb-1 block text-sm font-medium text-charcoal"
                  >
                    Tanggal resepsi pernikahan *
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
                    required
                  />
                  {resepsiDateError ? (
                    <p className="mt-1 text-xs text-danger-ink">{resepsiDateError}</p>
                  ) : resepsiBeforeAkad ? (
                    <p className="mt-1 text-xs text-warning-ink">
                      Periksa kembali: tanggal resepsi lebih awal dari tanggal akad nikah.
                    </p>
                  ) : resepsiDatePreview ? (
                    <p className="mt-1 text-xs text-deep-sage">Terpilih: {resepsiDatePreview}</p>
                  ) : (
                    <p className="mt-1 text-xs text-muted">Format kalender / 4 digit tahun.</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="resepsiTime"
                    className="mb-1 block text-sm font-medium text-charcoal"
                  >
                    Jam resepsi pernikahan *
                  </label>
                  <input
                    id="resepsiTime"
                    name="resepsiTime"
                    type="text"
                    value={values.resepsiTime}
                    onChange={(e) => updateField("resepsiTime", e.target.value)}
                    placeholder="Contoh: 11.00 - 14.00 WIB"
                    aria-invalid={Boolean(resepsiTimeError)}
                    className={`form-field ${resepsiTimeError ? "border-danger" : ""}`}
                    required
                  />
                  {resepsiTimeError ? (
                    <p className="mt-1 text-xs text-danger-ink">{resepsiTimeError}</p>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="space-y-3 border-t border-border pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[11px] font-semibold tracking-[0.12em] text-deep-sage uppercase">
                  Lokasi Acara
                </h3>
                <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-medium text-charcoal select-none sm:min-h-[36px]">
                  <input
                    type="checkbox"
                    checked={sameLocation}
                    onChange={(e) => handleSameLocationToggle(e.target.checked)}
                    className="h-4 w-4 rounded border-border accent-deep-sage"
                  />
                  Lokasi resepsi sama dengan lokasi akad
                </label>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-3 rounded-[10px] border border-border/80 bg-ivory/40 p-3.5">
                  <p className="text-xs font-semibold text-charcoal">Akad Nikah</p>
                  <div>
                    <label
                      htmlFor="akadAddress"
                      className="mb-1 block text-sm font-medium text-charcoal"
                    >
                      Alamat lokasi akad nikah *
                    </label>
                    <textarea
                      id="akadAddress"
                      name="akadAddress"
                      rows={2}
                      value={values.akadAddress}
                      onChange={(e) => updateAkadLocationField("akadAddress", e.target.value)}
                      placeholder="Nama masjid/gedung/rumah, jalan, kecamatan, kota"
                      aria-invalid={Boolean(akadAddressError)}
                      className={`form-field ${akadAddressError ? "border-danger" : ""}`}
                      required
                    />
                    {akadAddressError ? (
                      <p className="mt-1 text-xs text-danger-ink">{akadAddressError}</p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="akadMapsUrl"
                      className="mb-1 block text-sm font-medium text-charcoal"
                    >
                      Tautan Google Maps akad nikah *
                    </label>
                    <input
                      id="akadMapsUrl"
                      name="akadMapsUrl"
                      type="url"
                      inputMode="url"
                      value={values.akadMapsUrl}
                      onChange={(e) => updateAkadLocationField("akadMapsUrl", e.target.value)}
                      placeholder="https://maps.app.goo.gl/..."
                      aria-invalid={Boolean(akadMapsUrlError)}
                      className={`form-field ${akadMapsUrlError ? "border-danger" : ""}`}
                      required
                    />
                    {akadMapsUrlError ? (
                      <p className="mt-1 text-xs text-danger-ink">{akadMapsUrlError}</p>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-3 rounded-[10px] border border-border/80 bg-ivory/40 p-3.5">
                  <p className="text-xs font-semibold text-charcoal">Resepsi Pernikahan</p>
                  <div>
                    <label
                      htmlFor="resepsiAddress"
                      className="mb-1 block text-sm font-medium text-charcoal"
                    >
                      Alamat lokasi resepsi pernikahan *
                    </label>
                    <textarea
                      id="resepsiAddress"
                      name="resepsiAddress"
                      rows={2}
                      value={values.resepsiAddress}
                      onChange={(e) =>
                        updateResepsiLocationField("resepsiAddress", e.target.value)
                      }
                      placeholder="Nama gedung/hotel/rumah, jalan, kecamatan, kota"
                      aria-invalid={Boolean(resepsiAddressError)}
                      className={`form-field ${resepsiAddressError ? "border-danger" : ""}`}
                      required
                    />
                    {resepsiAddressError ? (
                      <p className="mt-1 text-xs text-danger-ink">{resepsiAddressError}</p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="resepsiMapsUrl"
                      className="mb-1 block text-sm font-medium text-charcoal"
                    >
                      Tautan Google Maps resepsi pernikahan *
                    </label>
                    <input
                      id="resepsiMapsUrl"
                      name="resepsiMapsUrl"
                      type="url"
                      inputMode="url"
                      value={values.resepsiMapsUrl}
                      onChange={(e) =>
                        updateResepsiLocationField("resepsiMapsUrl", e.target.value)
                      }
                      placeholder="https://maps.app.goo.gl/..."
                      aria-invalid={Boolean(resepsiMapsUrlError)}
                      className={`form-field ${resepsiMapsUrlError ? "border-danger" : ""}`}
                      required
                    />
                    {resepsiMapsUrlError ? (
                      <p className="mt-1 text-xs text-danger-ink">{resepsiMapsUrlError}</p>
                    ) : null}
                  </div>
                </div>
              </div>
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
                    Kisah singkat &amp; rekening amplop digital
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
                className={showOptional ? "mt-3.5 space-y-3.5" : "hidden"}
              >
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

                <div className="space-y-2.5 border-t border-border pt-3">
                  <p className="text-xs font-semibold text-charcoal">Amplop digital</p>
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="giftBankName"
                        className="mb-1 block text-sm font-medium text-charcoal"
                      >
                        Nama bank / e-wallet
                      </label>
                      <input
                        id="giftBankName"
                        name="giftBankName"
                        type="text"
                        list="gift-bank-options"
                        maxLength={80}
                        value={values.giftBankName}
                        onChange={(e) => updateField("giftBankName", e.target.value)}
                        placeholder="Contoh: BCA, BRI, Mandiri, DANA"
                        className="form-field"
                      />
                      <datalist id="gift-bank-options">
                        <option value="BCA" />
                        <option value="BRI" />
                        <option value="BNI" />
                        <option value="Mandiri" />
                        <option value="BSI" />
                        <option value="CIMB Niaga" />
                        <option value="Bank Danamon" />
                        <option value="Permata Bank" />
                        <option value="BTN" />
                        <option value="SeaBank" />
                        <option value="Bank Jago" />
                        <option value="GoPay" />
                        <option value="OVO" />
                        <option value="DANA" />
                        <option value="ShopeePay" />
                      </datalist>
                    </div>

                    <div>
                      <label
                        htmlFor="giftInfo"
                        className="mb-1 block text-sm font-medium text-charcoal"
                      >
                        No. rekening / HP &amp; atas nama
                      </label>
                      <input
                        id="giftInfo"
                        name="giftInfo"
                        type="text"
                        maxLength={400}
                        value={values.giftInfo}
                        onChange={(e) => updateField("giftInfo", e.target.value)}
                        placeholder="Contoh: 1234567890 a.n. Nadia Putri"
                        className="form-field"
                      />
                    </div>
                  </div>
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
                    {isInvitation ? "Undangan Digital" : "Hias & Sewa"} ·{" "}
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
              <p>Hosting aktif maksimal 1 tahun; maksimal 3x revisi gratis (selanjutnya Rp25.000/revisi).</p>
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
