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
export class BlockBoundary extends Component<
  { name: string; lang: Lang; children: ReactNode },
  { error: string | null }
> {
  state = { error: null as string | null };

  static getDerivedStateFromError(err: unknown) {
    return { error: err instanceof Error ? err.message : String(err) };
  }

  componentDidUpdate(prev: { children: ReactNode }) {
    // Veri değişince yeniden dene: kullanıcı hatayı alanı düzelterek gideriyor olabilir.
    if (this.state.error && prev.children !== this.props.children) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div
        role="alert"
        className="border-2 border-dashed border-[#d97706] bg-[#fdf3e7] p-4 font-mono text-[12px] text-[#7a4a12]"
      >
        {ui(this.props.lang, "customRenderError", { name: this.props.name })}
        <br />
        {this.state.error}
      </div>
    );
  }
}
