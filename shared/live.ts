import { createCanvasAdapter, type Canvas, type Vertex } from "@paperboatlab/collab/canvas";
import { type Board, type BoardCard, readBoard } from "./boards.ts";

export function vertex({ id, ...properties }: BoardCard, order: number): Vertex {
  return { id, x: 0, y: 0, name: id, properties: { ...properties, order } };
}
export function boardText(board: Board) {
  return JSON.stringify({
    nodes: [
      { id: "board", name: board.name, x: 0, y: 0, properties: { columns: board.columns } },
      ...board.cards.map((card, i) => vertex({ ...card, id: `card:${card.id}` }, i)),
    ],
    edges: [],
  });
}
export function toBoard(state: Canvas): Board {
  const meta = state.nodes.get("board");
  if (!meta || state.edges.size) throw new RangeError("Invalid Board");
  const cards = [...state.nodes.values()]
    .filter((n) => n !== meta)
    .map((n) => {
      if (!n.id.startsWith("card:") || !Number.isSafeInteger(n.properties?.order)) throw new RangeError("Invalid card");
      return { ...n.properties, id: n.id.slice(5), order: Number(n.properties?.order) };
    })
    .sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
  return readBoard({ cards, name: meta.name, columns: meta.properties?.columns });
}
export const boardAdapter = createCanvasAdapter((state) => {
  try {
    toBoard(state);
    return true;
  } catch {
    return false;
  }
});
/** Where a shared Board is, in a hub's folder for Julix's files (a share is always a hub's). */
export const BOARDS = ".paperboat/julix/boards/";
export const isBoard = (file: string) => file.startsWith(BOARDS);
