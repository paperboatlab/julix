// The page's state, shared: one reducer over the parts the window's pieces read, given to them by one context
// (`PageProvider` around `App`, `usePage()` inside). Each part is a pure module in client/state/ with its own tests.
import { createContext, useContext, useMemo, useReducer, type Dispatch, type ReactNode } from "react";
import { SESSION, sessionReducer, type SessionAction, type SessionView } from "./session.ts";
import { storedTabs, tabsReducer, type TabsAction, type TabsView } from "./tabs.ts";

export type PageState = {
  /** The Julia session: runs, variables, a debug run's stop (client/state/session.ts). */
  session: SessionView;
  /** The tab strip (client/state/tabs.ts). */
  tabs: TabsView;
};

export type PageAction = SessionAction | TabsAction;

/** The page as it opens: the tabs this browser kept, no session yet. */
export const firstPage = (): PageState => ({ session: SESSION, tabs: storedTabs() });

export function pageReducer(s: PageState, a: PageAction): PageState {
  if (a.type.startsWith("tabs/")) {
    const tabs = tabsReducer(s.tabs, a as TabsAction);
    return tabs === s.tabs ? s : { ...s, tabs };
  }
  const session = sessionReducer(s.session, a as SessionAction);
  return session === s.session ? s : { ...s, session };
}

const Page = createContext<{ state: PageState; dispatch: Dispatch<PageAction> } | null>(null);

export function PageProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(pageReducer, undefined, firstPage);
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <Page value={value}>{children}</Page>;
}

/** The page's state and its dispatch; inside `PageProvider` only. */
export function usePage() {
  const page = useContext(Page);
  if (!page) throw new Error("usePage outside PageProvider");
  return page;
}
