import { afterEach, describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import App from "./App";
import { fake, TEST_USER } from "./test/fakeSupabase";
import { BOARD_ID, boardRow, cardRow, renderInRoot, setupUser } from "./test/utils";

const SIGN_IN_TITLE = "Flowboard – Simple Kanban task boards";
const robots = () => document.head.querySelector<HTMLMetaElement>('meta[name="robots"]')?.content;

afterEach(() => {
  window.location.hash = "";
});

function signedIn() {
  fake.session = { user: TEST_USER };
}

describe("when signed out", () => {
  it("shows the sign-in page, which search engines may index, with the descriptive title", async () => {
    renderInRoot(<App />);
    expect(await screen.findByRole("heading", { level: 1, name: "Flowboard" })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe(SIGN_IN_TITLE));
    await waitFor(() => expect(robots()).toBe("index, follow"));
  });

  it("has a main landmark", async () => {
    renderInRoot(<App />);
    expect(await screen.findByRole("main")).toBeInTheDocument();
  });
});

describe("when signed in", () => {
  it("keeps the app out of search results", async () => {
    signedIn();
    renderInRoot(<App />);
    await screen.findByRole("heading", { name: "My Boards" });
    await waitFor(() => expect(robots()).toBe("noindex, nofollow"));
  });

  it("titles each page (boards list, then a board)", async () => {
    signedIn();
    fake.seed("boards", [boardRow({ id: BOARD_ID, name: "Roadmap" })]);
    renderInRoot(<App />);
    await screen.findByRole("heading", { name: "My Boards" });
    await waitFor(() => expect(document.title).toBe("My Boards – Flowboard"));

    window.location.hash = `#/boards/${BOARD_ID}`;
    await screen.findByRole("heading", { name: "Roadmap" });
    await waitFor(() => expect(document.title).toBe("Roadmap – Flowboard"));
  });

  it("shows a board inside a single main landmark that holds its heading, with a breadcrumb", async () => {
    signedIn();
    fake.seed("boards", [boardRow({ id: BOARD_ID, name: "Roadmap" })]);
    fake.seed("cards", [cardRow({ title: "Alpha" })]);
    window.location.hash = `#/boards/${BOARD_ID}`;
    renderInRoot(<App />);

    const main = await screen.findByRole("main");
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(within(main).getByRole("heading", { level: 1 })).toHaveTextContent("Roadmap");
    expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toBeInTheDocument();
    expect(within(main).getByRole("region", { name: "Backlog" })).toBeInTheDocument();
  });

  it("has a Main navigation landmark with the logo link, and no duplicate 'Boards' link", async () => {
    signedIn();
    renderInRoot(<App />);
    await screen.findByRole("heading", { name: "My Boards" });
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { name: /Flowboard/ })).toHaveAttribute("href", "#/boards");
    expect(within(nav).queryByRole("link", { name: "Boards" })).not.toBeInTheDocument();
  });

  it("shows who is signed in in the account menu, and Sign out goes back to the sign-in page", async () => {
    signedIn();
    const user = setupUser();
    renderInRoot(<App />);
    await screen.findByRole("heading", { name: "My Boards" });
    expect(screen.queryByRole("button", { name: "Sign out" })).not.toBeInTheDocument(); // no separate button any more

    await user.click(screen.getByRole("button", { name: "Account menu" }));
    expect(screen.getByText("Signed in as")).toBeInTheDocument();
    expect(screen.getByText(TEST_USER.email)).toBeInTheDocument();
    await user.click(screen.getByRole("menuitem", { name: "Sign out" }));

    expect(fake.auth.signOut).toHaveBeenCalled();
    expect(await screen.findByRole("heading", { level: 1, name: "Flowboard" })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe(SIGN_IN_TITLE));
    await waitFor(() => expect(robots()).toBe("index, follow"));
  });
});

describe("the style guide page", () => {
  it("is not indexed and has its own title", async () => {
    window.location.hash = "#/design-system";
    renderInRoot(<App />);
    await screen.findByText(/design system/i);
    await waitFor(() => expect(robots()).toBe("noindex, nofollow"));
    await waitFor(() => expect(document.title).toBe("Style guide – Flowboard"));
  });
});
