// A small store outside React (useSyncExternalStore): the editor's cursor, which only its footer redraws for.

/** A value a few parts of the page read (useSyncExternalStore), set without redrawing the rest. */
export function store<T extends Record<string, unknown>>(first: T) {
  let v = first;
  const subs = new Set<() => void>();
  return {
    get: () => v,
    set: (n: T) => {
      if (Object.keys(n).every((k) => n[k] === v[k])) return;
      v = n;
      for (const f of subs) f();
    },
    sub: (f: () => void) => {
      subs.add(f);
      return () => {
        subs.delete(f);
      };
    },
  };
}

/** The cursor, for the editor's footer. */
export type Cursor = ReturnType<typeof store<{ line: number; col: number }>>;
