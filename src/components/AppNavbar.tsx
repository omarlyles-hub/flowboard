import { Avatar, Button, Logo, Navbar, ThemeSwitch } from "../design-system";
import { navigate } from "../lib/router";

interface Props {
  email: string;
  onSignOut: () => void;
}

/** App-level primary navbar (Figma "Navbar / Primary"). */
export default function AppNavbar({ email, onSignOut }: Props) {
  return (
    <Navbar
      start={
        <>
          <a className="brand-link" href="#/boards" onClick={() => navigate("/boards")}>
            <Logo />
            <span className="text-body-md">FlowBoard</span>
          </a>
          <a className="nav-link text-body-md" href="#/boards">
            Boards
          </a>
        </>
      }
      end={
        <>
          <ThemeSwitch />
          <span className="navbar-user" title={email}>
            <Avatar name={email} />
          </span>
          <Button variant="ghost" onClick={onSignOut}>
            Sign out
          </Button>
        </>
      }
    />
  );
}
