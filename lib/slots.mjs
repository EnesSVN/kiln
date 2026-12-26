/**
 * Blocks that hold other blocks.
 *
 * Their child blocks are saved in site.json inside the block's own props,
 * under the keys listed here, as the same { id, type, props } records as a
 * page's blocks. .mjs because the export (Node) reads it as well as the
 * studio.
 */
export const SLOT_PROPS = {
  Columns: ["col1", "col2", "col3", "col4"],
};

/** The prop keys that hold child blocks for this block type. */
export function slotKeys(type) {
  return Object.hasOwn(SLOT_PROPS, type) ? SLOT_PROPS[type] : [];
}

/** A node's direct child blocks, slot after slot. */
export function childNodes(node) {
  return slotKeys(node?.type).flatMap((key) => {
    const value = node?.props?.[key];
    return Array.isArray(value) ? value.filter((n) => n && typeof n === "object" && typeof n.type === "string") : [];
  });
}

/** Every node in a list, the nested ones too, parents before their children. */
export function flattenNodes(nodes) {
  return (Array.isArray(nodes) ? nodes : []).flatMap((n) => [n, ...flattenNodes(childNodes(n))]);
}
