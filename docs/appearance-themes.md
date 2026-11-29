# Shared Appearance settings

Appearance is available in both the ministry and personal account. It uses one theme registry and the existing phone shell, settings navigation and persistence model. The feature changes semantic colors, keeping the approved typography, sizing, layout, floating navigation and component behavior.

## Requirement and sources

The original twelve selections are listed in Harvest V2's [founder-selected theme specification](https://github.com/bumbmatei-sys/harvest-v2/blob/main/docs/design/theme-candidates.md), linked from the [design-system specification](https://github.com/bumbmatei-sys/harvest-v2/blob/main/docs/design-system.md). Source document blob hashes reviewed on 29 November 2026 were `237c84756da11f14a44d1bfc0f20234bc8d7ddae` and `3d0887c1ff8a035f70e45fb9bdde091f43781548`. The later Petrol & Ember addition is outside the requested original twelve.

The exact light/dark color definitions were retrieved from each author's public Copy CSS payload on 21st.dev. Only color token values are used; no component code, fonts, templates or artwork was imported.

| Theme | Primary source |
| --- | --- |
| Claude | https://21st.dev/@serafimcloud/themes/claude |
| Sage Garden | https://21st.dev/@serafimcloud/themes/sage-garden |
| Amber Slate | https://21st.dev/@serafimcloud/themes/amber-slate |
| Supabase | https://21st.dev/@serafimcloud/themes/supabase |
| Indigo Mono | https://21st.dev/@serafimcloud/themes/indigo-mono |
| Amber Hearth | https://21st.dev/@serafimcloud/themes/amber-hearth |
| Darkmatter | https://21st.dev/@serafimcloud/themes/darkmatter |
| Meridian Blue | https://21st.dev/@serafimcloud/themes/meridian-blue |
| Discord Linen | https://21st.dev/@serafimcloud/themes/discord-linen |
| Honey Glow | https://21st.dev/@serafimcloud/themes/honey-glow |
| Honey Glow Gold | https://21st.dev/@serafimcloud/themes/honey-glow-gold |
| Taranom Emerald Gold | https://21st.dev/@rashidhamedas/themes/taranom-emerald-gold-1784716637053 |

### Normalization and faithful adaptation

- `appearance-palettes.js` retains the source's semantic color values, converted from hex, HSL or OKLCH to sRGB hex. Taranom's bare HSL triplets are normalized as HSL colors. Discord Linen's published light ring token is missing a closing parenthesis; its normalized color is `#999999`.
- Amber Hearth and Darkmatter publish identical light/dark color tokens. Their source fonts differ, but mobile typography stays consistent. Both names remain selectable as requested; the color layer intentionally does not invent a difference between them.
- Source primary fills remain intact. Shared body ink targets at least 7:1 contrast and supporting text at least 6:1 across the actual page, raised, selected, field and tinted surfaces. Colored icon/link ink targets at least 5.5:1 across those same surfaces. Solid primary actions retain a paired foreground with at least 4.5:1 contrast. The source values remain separately available in the registry.
- Raised surfaces, tinted selections and support colors are derived from the chosen palette. Success, warning and error colors retain their meaning across palettes. A dark preset with a white secondary button does not turn every raised panel white.
- The original mobile palette remains the default in Night mode and can be restored with Original. It is separate from the twelve requested optional themes and receives the same readability improvements.

## Interaction and persistence

Day, Night and System are separate from the theme choice. The mode picker uses miniature light, dark and diagonal split previews; the twelve theme buttons use the same miniature-window design in a two-column grid, selected outlines and checkmarks. Theme search changes the visible choices without losing the active selection. Changes apply immediately and save automatically.

The personal entry is Profile → Preferences → Appearance. The ministry entry is Profile → Workspace settings → Appearance. Back returns to the settings context that opened the screen. The screen hides global creation and navigation, matching other focused settings pages.

Validated preferences use `harvest-appearance-v1` in browser storage. App switching keeps the same preferences. System mode follows `prefers-color-scheme` changes; explicit modes remain fixed. Mount cleanup removes storage/media listeners, including Strict Mode remounts. Invalid stored values fall back to Original Night.

## Theme coverage and intentional exceptions

Shared tokens cover the shell, navigation, creation menu, forms, inbox, AI, posts, communities, learning and account screens. Existing colored icon pills keep their roles using theme-aware support colors. Floating navigation's surrounding container stays transparent.

Text primitives explicitly inherit their app context at the scoped root, and Lucide strokes use their computed icon color. This keeps surrounding preview-page styles from replacing a theme's label or icon ink; component-specific and artwork color declarations still take precedence.

Interactive controls use their own paired surface, foreground, selection and boundary tokens. Top navigation pills, lower section pills, bottom navigation, filters, creation choices and learning tabs use soft neutral outlines. Selected fills retain at least 1.5:1 contrast against their tracks, with a subtle 1px inset edge tinted toward the theme accent. Outer edges target 1.5:1 against the page, track and elevated surface; selected edges target 1.6:1 against the selected fill. Readable labels, icons and filled selection states carry the hierarchy, while keyboard focus keeps its distinct outline. These are paint changes: pill geometry, spacing, icon roles, and the transparent area behind floating navigation are unchanged.

Product/community artwork, dark video stages, document paper and the publishing editor's own page-theme previews keep their intentional colors. Fixed dark event, ministry, livestream and community covers pair their titles, captions and icons with readable light ink in every app mode. The default Bible reader and its App theme preview follow the app; explicit Paper and Sepia reading modes keep their own paired hover and selection colors. Highlight swatch selection uses the surrounding app's foreground for a visible outline in Day and Night.

## Verification

`tests/appearance.test.mjs` exercises both settings entrances, every theme in both modes, selection states, essential text/button contrast, Original restore, search, navigation/account switching, persistence, invalid preferences and live System changes with listener cleanup. Other UI tests continue to cover the established ministry/personal flows. CSS conversion preserved existing non-color layout declarations.

`tests/control-contrast.test.mjs` additionally checks consuming controls in the mounted DOM using the generated stylesheet with active theme variables resolved to concrete colors. This catches missing CSS bindings and faint selected states that root-token checks alone cannot detect. It is a resolved CSS/DOM regression check; it does not substitute for visual browser review.

Run `npm test` and `npm run build`. Generate a matching in-chat preview with `node scripts/build-harvest.mjs --preview /workspace/harvest-appearance.html --mode ministry --screen appearance`.

### Theme identity on the actual mobile controls

The accent contrast adjustment now starts with the theme primary hue and blends it into the card surface until the selection is distinguishable, rather than neutralizing an already faint fill. The primary action (+) uses the source primary and its paired readable foreground. Learning-card tints, profile and shortcut marks respond to the chosen palette; symbolic community tiles use paired inks and fills derived from the primary and chart colors. Original keeps its approved shortcut and create-button appearance. Existing text contrast targets and thin pill outlines are retained. Actual uploaded artwork and media are not recolored. The two identical source color palettes remain identical.
