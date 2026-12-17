import { Component, type ReactNode } from "react";
import { type Lang, ui } from "./i18n";

/**
 * Bir bloğun çizimi patlarsa yalnızca o blok hata gösterir, sayfa ayakta
 * kalır. STUDIO'YA AİT: editör tuvali ve /preview/current kullanıyor,
 * indirilen projeye gitmez (oradaki bloklar build'de zaten çizilmiş oluyor).
 *
 * Sınır olmadan tek bir bozuk blok bütün React ağacını düşürüyordu: tuval
 * bembeyaz kalıyor, araç çubuğu da gittiği için kullanıcı bloğu silemiyordu.
 */
export class BlokSinir extends Component<
  { ad: string; lang: Lang; children: ReactNode },
  { hata: string | null }
> {
  state = { hata: null as string | null };

  static getDerivedStateFromError(err: unknown) {
    return { hata: err instanceof Error ? err.message : String(err) };
  }

  componentDidUpdate(onceki: { children: ReactNode }) {
    // Veri değişince yeniden dene: kullanıcı hatayı alanı düzelterek gideriyor olabilir.
    if (this.state.hata && onceki.children !== this.props.children) this.setState({ hata: null });
  }

  render() {
    if (!this.state.hata) return this.props.children;
    return (
      <div
        role="alert"
        className="border-2 border-dashed border-[#d97706] bg-[#fdf3e7] p-4 font-mono text-[12px] text-[#7a4a12]"
      >
        {ui(this.props.lang, "customRenderError", { name: this.props.ad })}
        <br />
        {this.state.hata}
      </div>
    );
  }
}
