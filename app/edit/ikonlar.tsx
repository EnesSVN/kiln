import type { SVGProps } from "react";

/**
 * Editörün simgeleri. Paket eklemedik (kural 8): hepsi 24'lük ızgarada,
 * 1.75 kalınlığında çizgi; currentColor ile düğmenin rengini alıyor.
 * Yalnızca editörde kullanılıyor, indirilen projeye gitmiyor.
 */
type IkonProps = SVGProps<SVGSVGElement> & { boyut?: number };

function Ikon({ boyut = 16, children, ...rest }: IkonProps & { children: React.ReactNode }) {
  return (
    <svg
      width={boyut}
      height={boyut}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const SolPanelIkon = (p: IkonProps) => (
  <Ikon {...p}>
    <rect x="3" y="4" width="18" height="16" rx="2.5" />
    <path d="M9 4v16" />
  </Ikon>
);

export const SagPanelIkon = (p: IkonProps) => (
  <Ikon {...p}>
    <rect x="3" y="4" width="18" height="16" rx="2.5" />
    <path d="M15 4v16" />
  </Ikon>
);

export const GeriAlIkon = (p: IkonProps) => (
  <Ikon {...p}>
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </Ikon>
);

export const YineleIkon = (p: IkonProps) => (
  <Ikon {...p}>
    <path d="m15 14 5-5-5-5" />
    <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
  </Ikon>
);

export const AsagiOkIkon = (p: IkonProps) => (
  <Ikon {...p}>
    <path d="m6 9 6 6 6-6" />
  </Ikon>
);

export const SayfalarIkon = (p: IkonProps) => (
  <Ikon {...p}>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5" />
    <path d="M9 13h6M9 17h4" />
  </Ikon>
);

export const TemaIkon = (p: IkonProps) => (
  <Ikon {...p}>
    <path d="M12 21a9 9 0 1 1 9-9c0 2.2-1.8 3-3.5 3H16a2 2 0 0 0-1.5 3.3c.6.7.2 2.7-2.5 2.7z" />
    <circle cx="7.5" cy="11" r="1" fill="currentColor" />
    <circle cx="10.5" cy="7" r="1" fill="currentColor" />
    <circle cx="15" cy="7.5" r="1" fill="currentColor" />
  </Ikon>
);

export const AyarlarIkon = (p: IkonProps) => (
  <Ikon {...p}>
    <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
    <circle cx="16" cy="6" r="2" />
    <circle cx="10" cy="12" r="2" />
    <circle cx="18" cy="18" r="2" />
  </Ikon>
);

export const GecmisIkon = (p: IkonProps) => (
  <Ikon {...p}>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
    <path d="M12 7v5l3 2" />
  </Ikon>
);

export const KodIkon = (p: IkonProps) => (
  <Ikon {...p}>
    <path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" />
  </Ikon>
);

export const GozIkon = (p: IkonProps) => (
  <Ikon {...p}>
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </Ikon>
);

export const IndirIkon = (p: IkonProps) => (
  <Ikon {...p}>
    <path d="M12 3v12M7 10l5 5 5-5" />
    <path d="M5 21h14" />
  </Ikon>
);

export const YukleIkon = (p: IkonProps) => (
  <Ikon {...p}>
    <path d="M12 15V3M7 8l5-5 5 5" />
    <path d="M5 21h14" />
  </Ikon>
);

export const DahaIkon = (p: IkonProps) => (
  <Ikon {...p}>
    <circle cx="5" cy="12" r="1.2" fill="currentColor" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" />
    <circle cx="19" cy="12" r="1.2" fill="currentColor" />
  </Ikon>
);

export const OynatIkon = (p: IkonProps) => (
  <Ikon {...p}>
    <path d="M7 4.5v15l12-7.5z" />
  </Ikon>
);

export const DilIkon = (p: IkonProps) => (
  <Ikon {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" />
  </Ikon>
);

export const SifirlaIkon = (p: IkonProps) => (
  <Ikon {...p}>
    <path d="M3 6h18M8 6V4h8v2M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14" />
  </Ikon>
);

export const ArtiIkon = (p: IkonProps) => (
  <Ikon {...p}>
    <path d="M12 5v14M5 12h14" />
  </Ikon>
);

export const KalemIkon = (p: IkonProps) => (
  <Ikon {...p}>
    <path d="M4 20h4L19 9l-4-4L4 16z" />
    <path d="m13.5 6.5 4 4" />
  </Ikon>
);

export const CopIkon = SifirlaIkon;

export const TikIkon = (p: IkonProps) => (
  <Ikon {...p}>
    <path d="m5 12 4.5 4.5L19 7" />
  </Ikon>
);

export const KapatIkon = (p: IkonProps) => (
  <Ikon {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Ikon>
);

export const UyariIkon = (p: IkonProps) => (
  <Ikon {...p}>
    <path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
    <path d="M12 9v4M12 17h0" />
  </Ikon>
);

export const BilgiIkon = (p: IkonProps) => (
  <Ikon {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8h0" />
  </Ikon>
);

export const DosyaIkon = (p: IkonProps) => (
  <Ikon {...p}>
    <path d="M4 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
  </Ikon>
);

export const SiteIkon = (p: IkonProps) => (
  <Ikon {...p}>
    <rect x="3" y="4" width="18" height="16" rx="2.5" />
    <path d="M3 9h18" />
    <circle cx="6.5" cy="6.5" r=".6" fill="currentColor" />
    <circle cx="9" cy="6.5" r=".6" fill="currentColor" />
  </Ikon>
);

/** Kiln'in işareti: fırın ağzı. Renk düğmeden değil, kendi zemininden. */
export function KilnLogo({ boyut = 26 }: { boyut?: number }) {
  return (
    <svg width={boyut} height={boyut} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="8" fill="#18181b" />
      <path d="M9 24V14a7 7 0 0 1 14 0v10" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M16 23c-2.2 0-3.4-1.5-3.4-3.2 0-2 1.6-2.8 2.2-4.8 1.6 1.1 4.6 3 4.6 5.4 0 1.5-1.3 2.6-3.4 2.6z" fill="#f97316" />
    </svg>
  );
}
