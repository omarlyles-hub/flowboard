import { useState } from "react";
import {
  Avatar,
  Badge,
  Button,
  Field,
  Icon,
  IconButton,
  Input,
  Logo,
  Modal,
  ModalActions,
  Navbar,
  SegmentedControl,
  Select,
  SubNavbar,
  ThemeSwitch,
  Textarea,
  Tile,
} from "./index";
import type { IconName } from "./index";
import "./Showcase.css";

const SWATCHES = [
  "page-bg", "surface", "surface-subtle", "surface-hover", "text", "text-muted", "border",
  "primary", "primary-hover", "accent", "danger", "focus-fill", "avatar-bg",
  "tone-high-bg", "tone-medium-bg", "tone-low-bg",
];
const TYPE_STYLES: [string, string][] = [
  ["text-heading-xl-strong", "Heading XL / semibold"],
  ["text-heading-xl", "Heading XL"],
  ["text-heading-lg", "Heading LG"],
  ["text-body-md-strong", "Body MD / medium"],
  ["text-body-md", "Body MD"],
  ["text-body-sm-strong", "Body SM / medium"],
  ["text-body-sm", "Body SM"],
  ["text-label-caps", "Label caps"],
  ["text-caption", "Caption"],
];
const ICONS: IconName[] = ["plus", "upload", "logo", "x"];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="showcase__section">
      <h2 className="text-heading-lg">{title}</h2>
      <div className="showcase__row">{children}</div>
    </section>
  );
}

/** Living style guide: every token and component in one place (route: #/design-system). */
export default function Showcase() {
  const [tab, setTab] = useState("password");
  const [modal, setModal] = useState(false);

  return (
    <div className="showcase">
      <Navbar
        start={
          <>
            <Logo />
            <span className="text-body-md">Flowboard design system</span>
          </>
        }
        end={
          <>
            <a href="#/boards" className="text-body-sm">Back to app</a>
            <ThemeSwitch />
          </>
        }
      />
      <div className="showcase__body">
        <Section title="Color tokens">
          {SWATCHES.map((s) => (
            <div key={s} className="showcase__swatch">
              <span className="showcase__chip" style={{ background: `var(--${s})` }} />
              <code>--{s}</code>
            </div>
          ))}
        </Section>

        <Section title="Typography (Inter)">
          <div className="showcase__stack">
            {TYPE_STYLES.map(([cls, label]) => (
              <p key={cls} className={cls}>
                {label} — The quick brown fox
              </p>
            ))}
          </div>
        </Section>

        <Section title="Buttons">
          <Button>Primary</Button>
          <Button variant="accent" icon="plus">Accent</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger-text">Danger text</Button>
          <Button disabled>Disabled</Button>
        </Section>

        <Section title="Icons">
          {ICONS.map((n) => (
            <div key={n} className="showcase__swatch">
              <Icon name={n} size={24} />
              <code>{n}</code>
            </div>
          ))}
          <IconButton icon="x" label="Close" />
        </Section>

        <Section title="Form controls">
          <div className="showcase__form">
            <Input label="Input" placeholder="Enter card name..." />
            <Textarea label="Textarea (caps label)" labelStyle="caps" placeholder="Add a description..." />
            <Select label="Select" labelStyle="caps">
              <option>High</option>
              <option>Medium</option>
              <option>Low</option>
            </Select>
            <Field label="Custom field">
              <input className="ds-control" type="date" />
            </Field>
          </div>
        </Section>

        <Section title="Segmented control, badges, avatar, logo">
          <SegmentedControl
            label="Demo"
            value={tab}
            onChange={setTab}
            options={[
              { value: "password", label: "Password" },
              { value: "magic", label: "Magic link" },
              { value: "signup", label: "Sign up" },
            ]}
          />
          <Badge>3</Badge>
          <Badge variant="high">High</Badge>
          <Badge variant="medium">Medium</Badge>
          <Badge variant="low">Low</Badge>
          <Avatar name="user@example.com" />
          <Logo />
          <Logo size={48} />
        </Section>

        <Section title="Tile, sub navbar, modal">
          <Tile title="Project Title" meta="May 7, 2026" />
          <div className="showcase__wide">
            <SubNavbar>
              <span className="text-body-md-strong text-muted">Boards</span>
              <span className="text-body-md text-muted">/</span>
              <span className="text-heading-xl">new board</span>
              <span className="text-body-sm text-muted">4 columns</span>
            </SubNavbar>
          </div>
          <Button variant="secondary" onClick={() => setModal(true)}>Open modal</Button>
        </Section>
      </div>
      {modal && (
        <Modal title="Modal" onClose={() => setModal(false)} width={448}>
          <p className="text-body-sm text-muted">Overlay, Esc and close button all dismiss this dialog.</p>
          <ModalActions>
            <Button variant="ghost" onClick={() => setModal(false)}>Cancel</Button>
            <Button onClick={() => setModal(false)}>Save</Button>
          </ModalActions>
        </Modal>
      )}
    </div>
  );
}
