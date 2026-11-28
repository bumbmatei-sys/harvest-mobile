"use client";

import { useEffect, useRef, useState } from "react";
import { mountHarvest, type HarvestMode } from "../harvest/generated/runtime.mjs";
import { shellHTML } from "../harvest/generated/shell";
import { renderHarvestIcons } from "../harvest/render-icons";

type HarvestAppProps = { mode?: HarvestMode };

/** React owns this host; Harvest owns only its descendants. */
export default function HarvestApp({ mode = "ministry" }: HarvestAppProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    // A clean shell also supports Strict Mode's setup/cleanup/setup cycle.
    host.innerHTML = shellHTML;
    const root = host.firstElementChild;
    if (!(root instanceof HTMLElement)) {
      setError("Harvest could not open. Please reload the app.");
      return;
    }
    let dispose: (() => void) | undefined;
    try {
      dispose = mountHarvest(root, { mode, renderIcons: renderHarvestIcons });
    } catch (cause) {
      console.error("Harvest initialization failed", cause);
      setError("Harvest could not open. Please reload the app.");
    }
    return () => { dispose?.(); host.replaceChildren(); };
  }, [mode]);

  if (error) return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 px-6">
      <p role="alert">{error}</p>
      <button type="button" className="rounded-full bg-zinc-100 px-4 py-3 text-zinc-900" onClick={() => window.location.reload()}>Reload Harvest</button>
    </main>
  );
  return <><div ref={hostRef} className="harvest-app-host" dangerouslySetInnerHTML={{ __html: shellHTML }} /><noscript>Enable JavaScript to open Harvest.</noscript></>;
}
