// Make a package from these… in Julix (julix#114, #126; paperboat#259 P7; make-package-p7-3a9f.html): the files chosen
// in Files (Shift or Ctrl click; a folder stands for its files something takes) in the kit's MakePackage, the flow
// every app shares: what takes each file and what it becomes (the dry run, server/make.ts), a name you have a package
// of already warned of, Add files… (the folder's other files something takes, unticked), the make into the hub's
// packages/<name> or a folder, Install it for me now, and one toast with Show in Packages and Save as .pbpkg….
// Julix gives its words (makeWords.ts) and its server's calls.
import { kitToast, type useToasts } from "@paperboatlab/ui";
import { MakePackage as KitMakePackage, type MakeCalls, type MakeDry } from "@paperboatlab/ui/packages";
import { useEffect, useState } from "react";
import { api } from "./api.ts";
import { MAKE_FOLDER, licenceHint, makeLead } from "./makeWords.ts";

type Show = ReturnType<typeof useToasts>["show"];
const words = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** The kit's MakeCalls over Julix's server (/api/make…). */
export const julixMake: MakeCalls = {
  make: async ({ name, files, dry, to, license }) => {
    if (dry) return api.makeDry(name, files, to);
    const made = await api.makePackage({
      name,
      files,
      licence: license ?? "",
      where: to ? "folder" : "hub",
      folder: to,
    });
    return { name: made.name, folder: made.folder, version: made.version } as MakeDry; // the dry run's add-ons; make's version
  },
  install: async (folder) => (await api.installMade(folder)).installed, // how many add-ons went in: the toast says it
  pack: async (folder, to) => (await api.packPackage(folder, to)).file ?? `in ${to}`,
  openPackages: async () => void (await api.showPackages()),
  others: async () => (await api.makeFiles()).filter((f) => f.takes).map((f) => f.path),
};

export function MakePackage({
  paths,
  root,
  hub,
  home,
  show,
  pickFolder,
  onMade,
  onClose,
}: {
  /** The files (or folders) chosen in Files, as paths in the folder. */
  paths: string[];
  /** The folder on this computer: the dry run's paths are under it. */
  root: string;
  /** The hub's name when Julix works in one (and may write there): Where offers its packages/ first. */
  hub?: string;
  /** The home folder, said as ~. */
  home?: string;
  show: Show;
  /** A folder: the window's dialog, or one typed in a browser. */
  pickFolder: (title: string) => Promise<string | null>;
  /** It was made (the tree may hold it now). */
  onMade?: () => void;
  onClose: () => void;
}) {
  // a folder chosen stands for its files something takes; a file, itself (greyed when nothing takes it)
  const [files, setFiles] = useState<string[] | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: asks once, when the dialog opens
  useEffect(() => {
    api.makeFiles(paths).then(
      (r) => setFiles(r.map((f) => f.path)),
      (e) => {
        show(kitToast("kit.msg.make-files-unreadable", { error: words(e) }));
        onClose();
      },
    );
  }, []);
  if (!files) return null;
  return (
    <KitMakePackage
      paths={files}
      root={root}
      hub={hub}
      home={home}
      lead={makeLead}
      licenceHint={licenceHint}
      calls={julixMake}
      show={show}
      pickFolder={pickFolder}
      folderKey={MAKE_FOLDER}
      onMade={() => onMade?.()}
      onClose={onClose}
    />
  );
}
