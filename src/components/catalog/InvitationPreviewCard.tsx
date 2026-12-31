interface ThemeStyle {
  bg: string;
  accent: string;
  ink: string;
  label: string;
  heading: string;
}

const THEME_MAP: Record<string, ThemeStyle> = {
  "tema-daun-zaitun-editorial": {
    bg: "#F4F1E8",
    accent: "#58634F",
    ink: "#292B27",
    label: "Editorial Botanical",
    heading: "A & B",
  },
  "tema-kertas-cotton-minimal": {
    bg: "#FFFEFA",
    accent: "#858175",
    ink: "#292B27",
    label: "Cotton Minimal",
    heading: "R & N",
  },
  "tema-senja-dusty-rose": {
    bg: "#FAF2EE",
    accent: "#A96F63",
    ink: "#292B27",
    label: "Dusty Rose",
    heading: "D & S",
  },
  "tema-arsip-monokrom-hangat": {
    bg: "#ECEAE3",
    accent: "#292B27",
    ink: "#292B27",
    label: "Monokrom Hangat",
    heading: "K & M",
  },
  "tema-lamaran-intimate-linen": {
    bg: "#F3EEE4",
    accent: "#58634F",
    ink: "#292B27",
    label: "Intimate Linen",
    heading: "F & H",
  },
  "tema-adat-modern-dual-bahasa": {
    bg: "#F6F2EA",
    accent: "#58634F",
    ink: "#292B27",
    label: "Dual Bahasa",
    heading: "T & L",
  },
};

export function InvitationPreviewCard({ slug, title }: { slug: string; title: string }) {
  const theme = THEME_MAP[slug] ?? {
    bg: "#F4F1E8",
    accent: "#58634F",
    ink: "#292B27",
    label: "Undangan Digital",
    heading: "A & B",
  };

  return (
    <div
      className="flex h-full w-full items-center justify-center p-5"
      style={{ backgroundColor: "#EFECE3" }}
    >
      <div
        className="flex h-full max-h-[300px] w-[72%] max-w-[196px] flex-col justify-between rounded-[22px] border border-charcoal/15 p-4 shadow-sm"
        style={{ backgroundColor: theme.bg, color: theme.ink }}
      >
        <div className="flex items-center justify-center gap-1.5">
          <span className="h-px w-5 opacity-30" style={{ backgroundColor: theme.accent }} />
          <span
            className="h-1.5 w-1.5 rounded-full opacity-50"
            style={{ backgroundColor: theme.accent }}
          />
          <span className="h-px w-5 opacity-30" style={{ backgroundColor: theme.accent }} />
        </div>

        <div className="my-auto text-center">
          <p className="text-[10px] font-medium tracking-[0.14em] uppercase opacity-75">
            {theme.label}
          </p>
          <p className="editorial-heading mt-2 text-3xl leading-none" style={{ color: theme.ink }}>
            {theme.heading}
          </p>
          <p className="mt-2 line-clamp-2 text-[11px] leading-snug opacity-80">{title}</p>
          <div
            className="mx-auto mt-3 h-px w-12"
            style={{ backgroundColor: theme.accent }}
          />
          <p className="mt-2 text-[10px] opacity-75">Undangan Pernikahan</p>
        </div>

        <div
          className="rounded-full py-1.5 text-center text-[10px] font-medium text-paper"
          style={{ backgroundColor: theme.accent }}
        >
          Buka Undangan
        </div>
      </div>
    </div>
  );
}
