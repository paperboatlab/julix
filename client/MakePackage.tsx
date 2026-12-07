// Make a package from these… in Julix (julix#114, paperboat#259 P7; make-package-p7-3a9f.html): the files chosen in
// Files (Shift or Ctrl click) in the kit's MakePackageDialog, as Simplicial and Malachite do. What takes each file and
// what it becomes are the CLI's (server/make.ts: `addon kinds`, `package make --dry-run`); Add files… lists the
// folder's other files something takes. Where is the hub's packages/<name> in a hub, else a folder you pick (the last
// one remembered). Make package runs `package make`; then, with Install it for me now, `package install --from` it while
// a toast says so; one toast says how it went, with Show in Packages and Save as .pbpkg…. The words are makeWords.ts's.
import { readStored, writeStored, type useToasts } from "@paperboatlab/ui";
import { MakePackageDialog, defaultLicence, packageNameWhy, type MakeFile } from "@paperboatlab/ui/packages";
import { useEffect, useRef, useState } from "react";
import { api } from "./api.ts";
import { licenceHint, madeNote, makeLead, makingNote, refusedNote, type Made } from "./makeWords.ts";

type Show = ReturnType<typeof useToasts>["show"];
type Listed = { path: string; takes: string | null; kind: string | null };
const FOLDER = "julix.makeFolder";   // the last folder made into: a convenience of this browser only
const words = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function MakePackage({ paths, hub, show, pickFolder, onMade, onClose }: {
  /** The files chosen in Files, as paths in the folder. */
  paths: string[];
  /** The hub's name when Julix works in one (and may write there): Where offers its packages/ first. */
  hub?: string;
  show: Show;
  /** A folder: the window's dialog, or one typed in a browser. */
  pickFolder: (title: string) => Promise<string | null>;
  /** It was made (the tree may hold it now). */
  onMade?: () => void;
  onClose: () => void;
}) {
  const [listed, setListed] = useState<Listed[]>([]);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [name, setName] = useState("");
  const [plan, setPlan] = useState<{ becomes: { goesTo: string; name: string; from: string }[]; taken: string | null }>({ becomes: [], taken: null });
  const [licence, setLicence] = useState<string | null>(null);   // null: the default for what it becomes
  const [where, setWhere] = useState<"hub" | "folder">(hub ? "hub" : "folder");
  const [folder, setFolder] = useState(() => readStored(FOLDER, (v): v is string => typeof v === "string"));
  const [installNow, setInstallNow] = useState(true);
  const [busy, setBusy] = useState(false);

  const add = (rows: Listed[], choose: boolean) => {
    setListed((was) => [...was, ...rows.filter((r) => !was.some((w) => w.path === r.path))]);
    if (choose) setChosen((c) => new Set([...c, ...rows.filter((r) => r.takes).map((r) => r.path)]));
  };
  useEffect(() => {
    api.makeFiles(paths).then((r) => add(r, true), (e) => { show({ title: "Can't read the files", detail: words(e), state: "failed" }); onClose(); });
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  // what the chosen files become, asked again as the name or the files change (a moment after the last key)
  const picked = listed.filter((f) => f.takes && chosen.has(f.path)).map((f) => f.path);
  const asked = useRef(0);
  useEffect(() => {
    if (packageNameWhy(name) !== null || !picked.length) return setPlan({ becomes: [], taken: null });
    const n = ++asked.current;
    const t = setTimeout(() => api.makePlan(name, picked).then((p) => { if (n === asked.current) setPlan(p); }, () => {}), 250);
    return () => clearTimeout(t);
  }, [name, picked.join("\n")]);   // eslint-disable-line react-hooks/exhaustive-deps

  const kinds = [...new Set(listed.filter((f) => f.kind && chosen.has(f.path)).map((f) => f.kind!))];
  const lic = licence ?? defaultLicence(kinds);
  const inHub = where === "hub" && !!hub;
  const files: MakeFile[] = listed.map((f) => ({ path: f.path, takes: f.takes, chosen: chosen.has(f.path) }));

  const make = async () => {
    setBusy(true);
    let made: Made;
    try {
      made = await api.makePackage({ name, files: picked, licence: lic, where: inHub ? "hub" : "folder", folder: inHub ? undefined : folder });
    } catch (e) {
      setBusy(false);
      return void show({ ...refusedNote(name, words(e)), state: "failed" });   // the dialog stays: another name, another folder
    }
    if (!inHub && folder) writeStored(FOLDER, folder);
    onClose();
    onMade?.();
    const save = async () => {
      const to = await pickFolder(`Save ${made.name}-${made.version}.pbpkg in`);
      if (!to) return;
      const id = show({ title: `Saving ${made.name}-${made.version}.pbpkg`, state: "working" });
      api.packPackage(made.folder, to).then((r) => show({ id, title: `Saved ${made.name}-${made.version}.pbpkg`, detail: r.file ?? `in ${to}`, state: "done" }),
        (e) => show({ id, title: `Can't save ${made.name}-${made.version}.pbpkg`, detail: words(e), state: "failed" }));
    };
    const said = (m: Made, id?: number) => {
      const n = madeNote(m);
      show({ ...(id !== undefined ? { id } : {}), title: n.title, detail: n.detail, state: n.failed ? "failed" : "done", actions: [
        { label: "Show in Packages", primary: !n.failed, run: () => { api.showPackages().catch((e) => show({ title: "Can't open the Launcher", detail: words(e), state: "failed" })); } },
        { label: "Save as .pbpkg…", run: () => void save() },
      ] });
    };
    if (!installNow) return said(made);
    const id = show({ ...makingNote(made), state: "working" });
    try {
      said({ ...made, installed: (await api.installMade(made.folder)).installed }, id);
    } catch (e) {
      said({ ...made, why: words(e).split("\n")[0] }, id);
    }
  };

  return (
    <MakePackageDialog files={files} lead={makeLead}
      onToggle={(p) => setChosen((c) => { const n = new Set(c); if (n.has(p)) n.delete(p); else n.add(p); return n; })}
      onAddFiles={() => api.makeFiles().then((r) => add(r, false), (e) => show({ title: "Can't list the files", detail: words(e), state: "failed" }))}
      name={name} onName={setName} taken={plan.taken ?? undefined} becomes={plan.becomes}
      licence={lic} onLicence={setLicence} licenceHint={licenceHint(kinds)}
      hub={hub} where={inHub ? "hub" : "folder"} onWhere={setWhere} folder={folder}
      onPickFolder={() => pickFolder("Where to make the package").then((f) => { if (f) { setFolder(f); setWhere("folder"); } }, () => {})}
      installNow={installNow} onInstallNow={setInstallNow} busy={busy} onMake={() => void make()} onClose={onClose} />
  );
}
