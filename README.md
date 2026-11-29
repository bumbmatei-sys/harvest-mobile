# Harvest Mobile

Interactive Harvest app in the existing Next.js, TypeScript, React, Tailwind CSS and Radix stack.

## Run locally

```sh
npm install
npm run dev
```

- `/` opens the ministry workspace.
- `/free` opens the personal app.
- The profile menu switches between the two modes in the same app.

```sh
npm test
npm run typecheck
npm run build
npm start
```

`predev`, `prebuild`, `pretest`, and `pretypecheck` generate the imported runtime, shell, and stylesheet automatically. Generated files are ignored by Git and should not be edited.

## Editable source

`src/harvest/base.html` owns the compact mobile shell and shared social publishing flow. The `common`, `office`, `people`, `store`, `publish`, `core`, and `community` JavaScript/CSS modules contain the feature screens and local interactions. `shared.js` connects shared records; `integrate.js` owns routing and persistence.

The free account has four dedicated screen modules: `personal-account` (Home, Discover, checkout, profile and preferences), `personal-learning` (courses, lessons, notes, resources and downloads), `personal-bible` (reader, plans and annotations), and `personal-connect` (communities, conversations and events). They reuse shared product, learning and community records while keeping the ministry screen modules separate. See [the personal experience screen map](docs/personal-experience.md) for the navigation and interaction coverage.

`scripts/build-harvest.mjs` combines those editable modules into ordinary JavaScript and CSS imports. `src/components/harvest-app.tsx` mounts them directly inside React, with a typed boundary and complete event/timer cleanup for route changes and Strict Mode. Icons are bundled locally and rendered only inside the mounted app.

`create-menu.css` styles the two-column creation pills. `navigation.js` and `navigation.css` add bottom-tab shortcuts: hold a tab to choose one of its primary sections. Regular taps still navigate directly. Right-click and Arrow Up provide desktop and keyboard access; Escape or an outside tap dismisses the menu. Tabs with a single primary section open directly.

Primary sections stay at the top. The secondary section pills sit above the main navigation with a matching 44px create button on the right. Both rows float over the content with a transparent surrounding area; the scroll view extends behind them and has enough end padding to reveal its last items. AI and community chats reserve room for their composers, while creation and detail screens keep their own action footers.

To generate an in-chat HTML fragment from exactly the same source:

```sh
node scripts/build-harvest.mjs --preview /absolute/path/harvest-preview.html

# Open the same app directly in the free personal account:
node scripts/build-harvest.mjs --preview /absolute/path/harvest-personal.html --mode personal
```

The fragment uses the chat host's Lucide icons. The Next.js app continues to bundle its own icons.

Previews use the shared portrait phone shell: up to 398px wide and 804px tall, or 780px tall at narrow widths. The phone height is independent of the surrounding chat iframe; the content scrolls inside the phone with navigation anchored at its bottom.

## Appearance in both apps

Ministry: profile → Workspace settings → Appearance. Personal: profile → Preferences → Appearance. Both use the same 12-theme picker and independent Day, Night and System choices. Changes apply immediately across the app and persist when navigating, switching accounts or reopening it. Original Night preserves the approved mobile palette, and Original restores that look without resetting the chosen color mode.

`appearance-palettes.js` contains the sourced palette values; `appearance.js` maps them to shared semantic tokens, checks essential color-pair contrast and manages preferences. `appearance.css` styles the miniature theme previews. Typography, sizing, floating navigation and page layouts stay shared. [Theme sources and implementation notes](docs/appearance-themes.md) document the exact 12 selections and palette adaptations.

To open the interactive preview directly in Appearance:

```sh
node scripts/build-harvest.mjs --preview /absolute/path/harvest-appearance.html --mode ministry --screen appearance
```

The app uses local sample data. Drafts and supported workspace data persist in browser storage. Social publishing, messages, payments, account connections, and AI responses in this prototype do not contact live services.
