import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./lib/supabase";
import { useRoute } from "./lib/router";
import AuthScreen, { SetPasswordScreen } from "./components/Auth/AuthScreen";
import AppNavbar from "./components/AppNavbar";
import BoardsDashboard from "./components/Boards/BoardsDashboard";
import Board from "./components/Board/Board";
import Showcase from "./design-system/Showcase";
import { usePageTitle } from "./lib/usePageTitle";

export default function App() {
  const route = useRoute();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [recovering, setRecovering] = useState(false);

  // Signed-in pages (boards list, a board) set their own title.
  usePageTitle(
    route.name === "design-system"
      ? "Style guide"
      : !ready
        ? "Loading"
        : session && recovering
          ? "Choose a new password"
          : !session
            ? "Sign in"
            : null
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
  if (route.name === "design-system") return <Showcase />;

  if (!ready) return <div className="loading">Loading…</div>;
  if (session && recovering) return <SetPasswordScreen onDone={() => setRecovering(false)} />;
  if (!session) return <AuthScreen />;

  return (
    <div className="app">
      <AppNavbar email={session.user.email ?? ""} onSignOut={() => supabase.auth.signOut()} />
      {route.name === "board" ? <Board key={route.id} boardId={route.id} /> : <BoardsDashboard />}
    </div>
  );
}
