// The window while another folder or hub than its own is open and something here isn't saved (place.ts, App.tsx): it
// keeps that, sends it nowhere, and goes on by itself once its own is open again. So there is nothing to choose: the
// dialog says what it waits for, and gives what isn't saved to read and to copy.
import { Dialog, Key, windowControls } from "@paperboatlab/ui";
import { useEffect, useState, useSyncExternalStore } from "react";
import { api } from "./api.ts";
import { HELP } from "./help.ts";
import { onPlace, openNow } from "./place.ts";

export function OtherPlace({
  kind,
  unsaved,
}: {
  /** What the window is on. */
  kind: "folder" | "hub";
  /** The scripts with typing not yet in their files, the shown one's first. */
  unsaved: () => { path: string; text: string }[];
}) {
  const open = useSyncExternalStore(onPlace, openNow);
  const [copied, setCopied] = useState("");
  // asked as well as heard: an event can be missed
  useEffect(() => {
    const t = setInterval(() => void api.workspace().catch(() => {}), 2000);
    return () => clearInterval(t);
  }, []);
  const texts = unsaved(),
    win = windowControls();
  const copy = (path: string, text: string) =>
    navigator.clipboard.writeText(text).then(
      () => setCopied(path),
      () => setCopied(""),
    );
  return (
    <Dialog
      help={HELP["server-gone"]}
      className="disconnected"
      title={open ? `Another ${kind} is open` : `The ${kind} is closed`}
      wait
      // not on Reload: it opens as someone types, and Enter or Space must lose nothing
      focus={texts.length ? "textarea" : "p"}
      onClose={() => {}}
      actions={
        <>
          {win && <Key onClick={() => win.close()}>Close window</Key>}
          <Key kind="primary" onClick={() => location.reload()}>
            Reload
          </Key>
        </>
      }
    >
      <p tabIndex={-1}>
        What isn't saved here is for this window's {kind}, and goes into no other. The window goes on by itself once its
        own {kind} is open again; or copy what you need, then reload.
      </p>
      {texts.length ? (
        texts.map(({ path, text }) => (
          <div key={path} className="unsaved-text">
            <div>
              <span>{path}</span>
              <Key onClick={() => void copy(path, text)}>{copied === path ? "Copied" : "Copy"}</Key>
            </div>
            <textarea readOnly aria-label={`What you typed in ${path}`} value={text} />
          </div>
        ))
      ) : (
        <p>A Board has changes that aren't saved yet.</p>
      )}
    </Dialog>
  );
}
