// The Board view (julix#224 stages 5 to 8): in place of the script, the Figure pane and the Console, one Board of the
// folder's, drawn by the kit (FolderBoard). Julix's own: what a card shows (BoardCards.tsx), the words of its pin, Split
// into separate plots and Export… in a card's ⋯, and Save board as… in the Board's (a results .pbr, saveBoard.ts).
import type { MenuEntry } from "@paperboatlab/ui";
import { FolderBoard } from "@paperboatlab/ui/board";
import { boardFile } from "@paperboatlab/ui/board/file";
import { memo, useCallback, useMemo, useState } from "react";
import type { BoardCard, BoardFile, Pinned } from "../../shared/boards.ts";
import type { Figure, Variable } from "../api.ts";
import { HELP, toast } from "../help.ts";
import { usePage } from "../state/page.tsx";
import { FigureFace, figureSource, VariableFace } from "./BoardCards.tsx";
import { cardName, figureOf, lastRunOf, plotCards, runTime } from "./model.ts";
import type { SaveContext, saveBoard } from "./saveBoard.ts";
import type { Boards } from "./useBoards.ts";

export const BoardView = memo(function BoardView({
  boards,
  figures,
  variables,
  onSave,
  home,
  backTo,
}: {
  boards: Boards;
  figures: Figure[];
  variables: Variable[];
  /** Save board as…: the Board's cards as they show now, as a results file (saveBoard.ts). */
  onSave: (shown: BoardFile, cards: Omit<Parameters<typeof saveBoard>[1], keyof SaveContext>) => void;
  /** The home folder, said as ~. */
  home?: string;
  /** What going back shows: the script's name. */
  backTo: string;
}) {
  const { shown, pins, where } = boards;
  const vars = useMemo(() => new Map(variables.map((v) => [v.name, v])), [variables]);
  // the plots' titles of each figure the cards have read, by the figure's key (BoardCards.tsx figureSource)
  const [plots, setPlots] = useState<Record<string, string[]>>({});
  const onPlots = useCallback(
    (key: string, titles: string[]) =>
      setPlots((p) => (p[key] && p[key].join("\n") === titles.join("\n") ? p : { ...p, [key]: titles })),
    [],
  );
  const lastRun = lastRunOf(usePage().state.session.runs);
  if (!shown) return null;
  const { file, board } = shown;
  const hub = /(^|\/)\.paperboat\/julix\/boards$/.test(where.dir?.replace(/\\/g, "/") ?? "");
  const saving = { figures, variables: vars, pinned: (c: BoardCard) => pins.load(file, c), lastRun };

  /** Split into separate plots, for a figure whose plots have been read and are several. */
  const splitEntry = (c: BoardCard, pin: Pinned | null | undefined): MenuEntry[] => {
    const at = c.kind === "figure" ? figureSource(c, figures, pin, file, hub) : undefined;
    const count = at && "key" in at ? (plots[at.key]?.length ?? 0) : 0;
    if (count < 2) return [];
    const note = toast("julix.msg.board-card-split", { card: cardName(c), count: String(count) });
    return [
      {
        id: "card.split",
        label: "Split into separate plots",
        icon: "split-horizontal",
        meta: `${count} cards`,
        run: () => void boards.split(c, plotCards(c, count), note),
      },
    ];
  };
  /** A card's ⋯ › Export…: the card alone as a results file, as Save board as… writes a Board. */
  const exportCard = (c: BoardCard, name: string) => {
    const { at: _at, span: _span, ...alone } = c;
    onSave(
      { file, board: { ...board, name: `${board.name} · ${name}`, cards: [alone] } },
      { ...saving, name: `${file}-${boardFile(name)}` },
    );
  };

  return (
    <FolderBoard
      boards={boards}
      face={(card, { name, pin, place }) =>
        card.kind === "variable" ? (
          <VariableFace
            card={card}
            variable={vars.get(card.name ?? "")}
            pin={pin}
            file={file}
            hub={hub}
            place={place}
          />
        ) : (
          <FigureFace
            card={card}
            shownName={name}
            figures={figures}
            pin={pin}
            file={file}
            hub={hub}
            plots={plots}
            onPlots={onPlots}
            tile={place.size === "compact" || place.size === "normal"}
          />
        )
      }
      canPin={(c) => (c.kind === "variable" ? vars.has(c.name ?? "") : !("why" in figureOf(c, figures)))}
      pinTitle={(c, name, can) =>
        c.pinned
          ? `Pinned to the run of ${runTime(c.pinned)}: unpin ${name} to follow the script again`
          : can
            ? `Pin ${name}: keep this run when the script runs again`
            : `Nothing to pin: ${name} isn't there now`
      }
      cardMenu={(c, { name, pin }) => ({
        first: splitEntry(c, pin),
        last: [{ id: "card.export", label: "Export…", icon: "desktop-download", run: () => exportCard(c, name) }],
      })}
      boardMenu={[
        {
          id: "board.save",
          label: "Save board as…",
          icon: "file-results",
          disabled: !board.cards.length,
          why: "there is nothing on this Board yet",
          run: () => onSave(shown, saving),
        },
      ]}
      keptIn={hub ? ".paperboat/julix/boards" : ".julix/boards"}
      home={home}
      copyHint="Save board as… keeps a copy"
      backTo={backTo}
      help={HELP.board}
    />
  );
});
