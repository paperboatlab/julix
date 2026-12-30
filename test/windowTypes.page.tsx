// The page windowTypes.test.ts drives: every window of Julix's own (the kit tests its own), each with more in it than fits
// in a low window. One window a load, named after the #.
import "@paperboatlab/ui/tokens.css";
import "@paperboatlab/ui/ui.css";
import "@paperboatlab/ui/window.css";
import "../client/app.css";
import "../client/shared.css";
import { applyScale, DraftKeys } from "@paperboatlab/ui";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { TakenOut } from "../client/guest.tsx";
import { NotInstalled } from "../client/useScriptNeeds.tsx";

const nothing = () => {};
const session = { path: "swing.jl", text: "x = 1\n", status: () => ({ joined: true, head: "unsaved" }) };
const why = Array.from(
  { length: 80 },
  (_, i) => `${i}: Unsatisfiable requirements detected for package CSV [336ed68f]: it conflicts with your packages.`,
).join("\n");

const WINDOWS: Record<string, () => ReactNode> = {
  takenOut: () => <TakenOut by="Ada" />,
  takenOutUnsaved: () => <TakenOut by="Ada" keys={<DraftKeys session={session} recovery={["a", "b"]} />} />,
  notInstalled: () => <NotInstalled name="CSV" why={why} onClose={nothing} />,
};

const name = location.hash.slice(1);
Object.assign(window, { windows: Object.keys(WINDOWS), applyScale });
createRoot(document.getElementById("root")!).render(WINDOWS[name]?.());
