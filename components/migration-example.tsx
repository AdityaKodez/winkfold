"use client";

import { useEffect, useState } from "react";
import type { AvatarPack } from "@winkfold/avatars/core";
import CodeBlock from "./code-block";
import { MigrationPropTable, migrationCode } from "./migration-prop-table";
import { PackChoices, packExample } from "./pack-choices";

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
  const code = migrationCode(component, importLine);

  return (
    <>
      <MigrationPropTable component={component}>
        <div className="wf-docs-migration-packs" role="group" aria-label="Migration example pack">
          <PackChoices pack={pack} onPick={setPack} faces={faces} />
        </div>
      </MigrationPropTable>
      <CodeBlock language="tsx" code={code} />
    </>
  );
}
