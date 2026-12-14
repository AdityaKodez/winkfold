"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { InitialLibrarySession, useRestoreLibrarySession } from "@/lib/library-session";
import { DEFAULT_SESSION, LIBRARY_SESSION_KEY, type LibrarySessionState } from "@/lib/library-preferences";

const subscribe = () => () => {};

// A session cookie is shared between tabs. Before parsing the previews, check
// whether this tab needs different artwork. Only validated presets go in the script.
function restoreScript(initial: LibrarySessionState, query: Partial<LibrarySessionState>) {
  const expected = {
    shape: query.shape === undefined ? initial.shape : undefined,
    palette: query.palette === undefined ? initial.palette : undefined,
    pack: query.pack === undefined ? initial.pack : undefined,
    rawName: query.rawName === undefined ? DEFAULT_SESSION.rawName : undefined,
  };
  return `(function(){
    var tab=${JSON.stringify(DEFAULT_SESSION)},expected=${JSON.stringify(expected)};
    try { Object.assign(tab,JSON.parse(sessionStorage.getItem("${LIBRARY_SESSION_KEY}"))) } catch {}
    var changed=Object.keys(expected).filter(function(k){return tab[k]!==expected[k]});
    if(changed.length) document.currentScript.dataset.restore=changed.includes("shape")||changed.includes("palette")?"display":"identity";
  })()`;
}

export default function LibrarySessionPage({ initial, query, className, children }: {
  initial: LibrarySessionState;
  query: Partial<LibrarySessionState>;
  className: string;
  children: ReactNode;
}) {
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  useRestoreLibrarySession(initial, query);
  return (
    <InitialLibrarySession value={initial}>
      <main className={className}>
        {!hydrated && (
          <script
            suppressHydrationWarning
            dangerouslySetInnerHTML={{ __html: restoreScript(initial, query) }}
          />
        )}
        {children}
      </main>
    </InitialLibrarySession>
  );
}
