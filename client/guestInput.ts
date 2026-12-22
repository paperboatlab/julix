/** The files a shared hub's page opens, scripts first and the ones nearest the top before the rest: the first is what
 *  an address that names none shows. */
export function openable(listing?: { live: string[]; boards: string[] }) {
  const script = (p: string) => (p.endsWith(".jl") ? 0 : 1),
    depth = (p: string) => p.split("/").length;
  const live = [...(listing?.live ?? [])].sort((a, b) => script(a) - script(b) || depth(a) - depth(b));
  return [...live, ...(listing?.boards ?? [])];
}

export function initialGuestPath(files: string[], requested: string | null) {
  if (requested === null) return { path: files[0] ?? null, unavailable: false };
  return files.includes(requested) ? { path: requested, unavailable: false } : { path: null, unavailable: true };
}

export function parseScalarInput(input: string): { name: string; value: number } | null {
  const match = /^([A-Za-z][A-Za-z0-9_]{0,62})\s*=\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)$/.exec(
    input.trim(),
  );
  if (!match || match[1] === "ans") return null;
  const value = Number(match[2]);
  if (!Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value))) return null;
  return { name: match[1], value };
}
