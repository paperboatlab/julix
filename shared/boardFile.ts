// A Board as a results file (.pbr): what the page says of it (client/board/boardResults.ts) and the server has Paperboat's
// results service write (server/boardFile.ts; paperboat docs/pbr/api.md 2.3). Neither writes the file itself.

/** A TOML table as JSON: a date is its text, an integer past 2^53 its digits. */
export type Json = Record<string, unknown>;

export type BoardResults = {
  /** The title, the origin, the views and the Board's own layout. */
  manifest: Json;
  /** The scripts its figures came from, copied in. The first decides stale. */
  sources: { path: string; text: string }[];
  /** Each with its columns and its rows as CSV: whole rows in pieces the service takes at once. */
  tables: { table: Json; signals: Json[]; columns: string[]; rows: string[] }[];
  /** Every signal, in the order the file has them. */
  signals: Json[];
  parameters: Json[];
  events: Json[];
  log: Json[];
  /** The scenes of what signals can't hold: Julix's own parts, JSON. */
  parts: { part: string; text: string }[];
};
