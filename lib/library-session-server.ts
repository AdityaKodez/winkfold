import { cookies } from "next/headers";
import { LIBRARY_PREFERENCES_COOKIE, readLibraryQuery, readPreferences } from "./library-preferences";

export async function getInitialLibrarySession(searchParams?: PageProps<"/library">["searchParams"]) {
  const [store, params] = await Promise.all([cookies(), searchParams]);
  const preferences = readPreferences(store.get(LIBRARY_PREFERENCES_COOKIE)?.value);
  const query = params ? readLibraryQuery(params) : {};
  return { initial: { ...preferences, ...query }, query };
}
