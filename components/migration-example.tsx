"use client";

import { useEffect, useState } from "react";
import type { AvatarPack } from "@winkfold/avatars/core";
import CodeBlock from "./code-block";
import { PackChoices, packExample } from "./pack-choices";

const SHAPES = ["circle", "squircle", "square"] as const;

export default function MigrationExample() {
  const [faces, setFaces] = useState<Partial<Record<AvatarPack, string>>>({});
  const [pack, setPack] = useState<AvatarPack>("blocks");

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await fetch("/docs/boring-avatars-alternative/migration-faces", { signal: controller.signal });
        if (!response.ok) return;
        const markup: Record<AvatarPack, string> = await response.json();
        if (!controller.signal.aborted) setFaces(markup);
      } catch {
        // Pack selection still works without the decorative avatars.
      }
    };

    void load();
    return () => controller.abort();
  }, []);

  const { component, importLine } = packExample(pack);
  const code = `${importLine}

export function UserAvatar({ name }: { name: string }) {
  return (
    <${component} name={name} size={40}
      colors="boring" square={false} />
  );
}`;

  return (
    <>
      <table className="wf-docs-comparison" aria-label="Avatar prop migration">
        <thead>
          <tr>
            <th scope="col">
              boring-avatars
              <svg viewBox="0 0 46 20" fill="none" aria-hidden="true" className="wf-docs-try-arrow">
                <path d="M2 14Q19 4 43 10M36 3l7.5 7-9 5.5" />
              </svg>
            </th>
            <th scope="col">@winkfold/avatars</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row"><code>name, size, colors, title</code></th>
            <td>
              Keep all four props.
              <p>Use <code>colors=&quot;boring&quot;</code> for the original palette or pass another preset name.</p>
            </td>
          </tr>
          <tr>
            <th scope="row"><code>variant</code><p>beam, marble</p></th>
            <td>
              <code aria-live="polite">{component}</code> <span className="wf-docs-prop-default">omit variant</span>
              <div className="wf-docs-migration-packs" role="group" aria-label="Migration example pack">
                <PackChoices pack={pack} onPick={setPack} faces={faces} />
              </div>
            </td>
          </tr>
          <tr>
            <th scope="row">
              <code>square</code>
              <p><code>true</code> → square<br /><code>false</code> → circle</p>
            </th>
            <td>
              <code>square</code> or <code>shape</code>
              <div className="wf-docs-migration-shapes">
                {SHAPES.map((shape) => (
                  <span key={shape}>
                    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                      {shape === "squircle"
                        ? <path d="M8 1.5C10.85 1.5 12.43 1.5 13.47 2.53C14.5 3.57 14.5 5.15 14.5 8C14.5 10.85 14.5 12.43 13.47 13.47C12.43 14.5 10.85 14.5 8 14.5C5.15 14.5 3.57 14.5 2.53 13.47C1.5 12.43 1.5 10.85 1.5 8C1.5 5.15 1.5 3.57 2.53 2.53C3.57 1.5 5.15 1.5 8 1.5Z" fill="none" stroke="currentColor" strokeWidth="1.4" />
                        : <rect x="1.5" y="1.5" width="13" height="13" rx={shape === "circle" ? 6.5 : 0} fill="none" stroke="currentColor" strokeWidth="1.4" />}
                    </svg>
                    {shape}
                  </span>
                ))}
              </div>
            </td>
          </tr>
        </tbody>
      </table>
      <CodeBlock language="tsx" code={code} />
    </>
  );
}
