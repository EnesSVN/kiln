import { Component, type ReactNode } from "react";
import { type Lang, ui } from "./i18n";

/**
 * If a block's drawing blows up, only that block shows an error and the
 * page stays up. BELONGS TO THE STUDIO: used by the editor canvas and
 * /preview/current, it does not go into the downloaded project (the blocks
 * there are already drawn at build time).
 *
 * Without the boundary, a single broken block took down the whole React
 * tree: the canvas stayed blank, and since the toolbar went too, the user
 * could not delete the block.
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
    // Try again when the data changes: the user may be fixing the error by correcting the field.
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
