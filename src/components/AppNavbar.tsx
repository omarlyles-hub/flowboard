import { Avatar, Logo, Menu, Navbar, ThemeSwitch } from "../design-system";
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
        <nav className="navbar-nav" aria-label="Main">
          <a className="brand-link" href="#/boards" onClick={() => navigate("/boards")}>
            <Logo />
            <span className="text-body-md">Flowboard</span>
          </a>
        </nav>
      }
      end={
        <>
          <ThemeSwitch />
          <Menu
            label="Account menu"
            trigger={<Avatar name={email} size={28} />}
            header={
              <>
                <span className="text-caption text-muted">Signed in as</span>
                <span>{email}</span>
              </>
            }
            items={[{ label: "Sign out", onSelect: onSignOut }]}
          />
        </>
      }
    />
  );
}
