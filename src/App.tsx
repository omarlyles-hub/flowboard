import { lazy, Suspense, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./lib/supabase";
import { useRoute } from "./lib/router";
import AuthScreen, { SetPasswordScreen } from "./components/Auth/AuthScreen";
import AppNavbar from "./components/AppNavbar";
import { usePageTitle, useRobots } from "./lib/usePageTitle";

// Screens that only appear after the sign-in page are loaded on demand, so the sign-in page
// downloads less JavaScript.
const BoardsDashboard = lazy(() => import("./components/Boards/BoardsDashboard"));
const Board = lazy(() => import("./components/Board/Board"));
const Showcase = lazy(() => import("./design-system/Showcase"));

// Same text as the <title> in index.html, so crawlers see one title before and after JavaScript runs.
const SIGN_IN_TITLE = "Flowboard – Simple Kanban task boards";

const Loading = () => (
  <div className="loading" role="status">
    Loading…
  </div>
);

export default function App() {
  const route = useRoute();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [recovering, setRecovering] = useState(false);

  // The sign-in page is the only public page, so it is the only one search engines may index.
  const publicPage = !session && route.name !== "design-system";
  useRobots(publicPage);

  // Signed-in pages (boards list, a board) set their own title. While the session loads, the
  // title from index.html stays.
  usePageTitle(
    route.name === "design-system"
      ? "Style guide"
      : !ready
        ? null
        : session && recovering
          ? "Choose a new password"
          : !session
            ? SIGN_IN_TITLE
            : null,
    { full: publicPage }
  );

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // The style guide is public (no data), so it works before signing in.
  if (route.name === "design-system")
    return (
      <Suspense fallback={<Loading />}>
        <Showcase />
      </Suspense>
    );

  if (!ready) return <Loading />;
  if (session && recovering) return <SetPasswordScreen onDone={() => setRecovering(false)} />;
  if (!session) return <AuthScreen />;

  return (
    <div className="app">
      <AppNavbar email={session.user.email ?? ""} onSignOut={() => supabase.auth.signOut()} />
      <Suspense fallback={<Loading />}>
        {route.name === "board" ? <Board key={route.id} boardId={route.id} /> : <BoardsDashboard />}
      </Suspense>
    </div>
  );
}
