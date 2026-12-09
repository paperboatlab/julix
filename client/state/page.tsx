// The page's state, shared: one reducer over the parts the window's pieces read, given to them by one context
// (`PageProvider` around `App`, `usePage()` inside). Each part is a pure module in client/state/ with its own tests.
import { createContext, useContext, useMemo, useReducer, type Dispatch, type ReactNode } from "react";
import { SESSION, sessionReducer, type SessionAction, type SessionView } from "./session.ts";

export type PageState = {
  /** The Julia session: runs, variables, a debug run's stop (client/state/session.ts). */
  session: SessionView;
};

export type PageAction = SessionAction;

export const PAGE: PageState = { session: SESSION };

export function pageReducer(s: PageState, a: PageAction): PageState {
  const session = sessionReducer(s.session, a);
  return session === s.session ? s : { ...s, session };
}

const Page = createContext<{ state: PageState; dispatch: Dispatch<PageAction> } | null>(null);

export function PageProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(pageReducer, PAGE);
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <Page value={value}>{children}</Page>;
}

/** The page's state and its dispatch; inside `PageProvider` only. */
export function usePage() {
  const page = useContext(Page);
  if (!page) throw new Error("usePage outside PageProvider");
  return page;
}
