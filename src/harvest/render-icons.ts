import { createElement, icons, type IconNode } from "lucide";
import type { HarvestIconOptions } from "./generated/runtime.mjs";

const iconNodes = icons as unknown as Record<string, IconNode>;

/** Replace only icon placeholders inside the mounted app, never the document. */
export function renderHarvestIcons(root: HTMLElement, options: HarvestIconOptions = {}) {
  root.querySelectorAll<HTMLElement>("i[data-lucide]").forEach((placeholder) => {
    const name = placeholder.dataset.lucide ?? "circle";
    const exportName = name.split("-").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join("");
    const node = iconNodes[exportName] ?? iconNodes.Circle;
    const attrs: Record<string, string | number> = {
      width: 18, height: 18, "stroke-width": 1.7, "aria-hidden": "true", ...options.attrs,
    };
    for (const attribute of placeholder.attributes) {
      if (attribute.name !== "data-lucide") attrs[attribute.name] = attribute.value;
    }
    attrs.class = `lucide lucide-${name} ${placeholder.className}`.trim();
    const svg = createElement(node);
    for (const [name, value] of Object.entries(attrs)) svg.setAttribute(name, String(value));
    placeholder.replaceWith(svg);
  });
}
