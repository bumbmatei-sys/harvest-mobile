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

`scripts/build-harvest.mjs` combines those editable modules into ordinary JavaScript and CSS imports. `src/components/harvest-app.tsx` mounts them directly inside React, with a typed boundary and complete event/timer cleanup for route changes and Strict Mode. Icons are bundled locally and rendered only inside the mounted app.

`create-menu.css` styles the two-column creation pills. `navigation.js` and `navigation.css` add bottom-tab shortcuts: hold a tab to choose one of its primary sections. Regular taps still navigate directly. Right-click and Arrow Up provide desktop and keyboard access; Escape or an outside tap dismisses the menu. Tabs with a single primary section open directly.

To generate an in-chat HTML fragment from exactly the same source:

```sh
node scripts/build-harvest.mjs --preview /absolute/path/harvest-preview.html
```

The fragment uses the chat host's Lucide icons. The Next.js app continues to bundle its own icons.

The app uses local sample data. Drafts and supported workspace data persist in browser storage. Social publishing, messages, payments, account connections, and AI responses in this prototype do not contact live services.
