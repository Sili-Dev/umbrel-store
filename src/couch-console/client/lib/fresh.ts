const KEY = 'cc-renewed';

/** Whether the server hands out other pages than the one that is running here. */
export const outdated = (build: string) => !!__BUILD__ && build !== __BUILD__;

/**
 * Loads the page again to get the new version. Only once per version: if that did not
 * help, or if this browser cannot remember it, the old page is better than an endless loop.
 */
export function renew(build: string) {
  try {
    if (sessionStorage.getItem(KEY) === build) return false;
    sessionStorage.setItem(KEY, build);
    if (sessionStorage.getItem(KEY) !== build) return false;
  } catch {
    return false;
  }
  location.reload();
  return true;
}
