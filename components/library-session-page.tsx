"use client";

import { useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { InitialLibrarySession, updateLibrarySession, useRestoreLibrarySession } from "@/lib/library-session";
import { DEFAULT_SESSION, isShape, LIBRARY_SESSION_KEY, type LibrarySessionState } from "@/lib/library-preferences";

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
    var script=document.currentScript,main=script.parentElement,shape;
    if(!main.classList.contains("wf-lib-page") && !main.classList.contains("wf-lib-pack-page")) return;
    function remember(e){
      var button=e.target.closest?.("button.wf-lib-shape-pill");
      if(button && main.contains(button)) shape=button.value;
    }
    window.addEventListener("click",remember,true);
    script.takeShape=function(){
      window.removeEventListener("click",remember,true);
      return shape;
    };
  })()`;
}

export default function LibrarySessionPage({ initial, query, className, children }: {
  initial: LibrarySessionState;
  query: Partial<LibrarySessionState>;
  className: string;
  children: ReactNode;
}) {
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const startup = useRef<HTMLScriptElement & { takeShape?: () => string | undefined }>(null);
  useRestoreLibrarySession(initial, query);
  // The dock can be clicked before React attaches. The last choice wins over the URL preset.
  useLayoutEffect(() => {
    const shape = startup.current?.takeShape?.();
    if (isShape(shape)) updateLibrarySession({ shape });
  }, []);
  return (
    <InitialLibrarySession value={initial}>
      <main className={className}>
        {!hydrated && (
          <script
            ref={startup}
            suppressHydrationWarning
            dangerouslySetInnerHTML={{ __html: restoreScript(initial, query) }}
          />
        )}
        {children}
      </main>
    </InitialLibrarySession>
  );
}
