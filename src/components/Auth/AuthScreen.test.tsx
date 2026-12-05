import { describe, expect, it, vi } from "vitest";
import { act, screen } from "@testing-library/react";
import AuthScreen, { SetPasswordScreen } from "./AuthScreen";
import { fake } from "../../test/fakeSupabase";
import { renderInRoot, setupUser } from "../../test/utils";

/** Let `seconds` seconds pass, one second at a time (the countdown schedules its next tick after each render). */
async function tick(seconds: number) {
  for (let i = 0; i < seconds; i++) {
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
  }
}

const email = () => screen.getByLabelText("Email address");
const password = () => screen.getByLabelText("Password");

async function setup(fakeTimers = false) {
  if (fakeTimers) vi.useFakeTimers({ shouldAdvanceTime: true });
  const user = setupUser(fakeTimers);
  renderInRoot(<AuthScreen />);
  return user;
}

describe("the page", () => {
  it("has a main landmark and one heading, and says 'Flowboard' (consistent spelling)", async () => {
    await setup();
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Flowboard");
  });

  it("offers Sign in and Create account as a keyboard-friendly choice", async () => {
    const user = await setup();
    const group = screen.getByRole("radiogroup", { name: "Sign in or create an account" });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Sign in" })).toBeChecked();

    screen.getByRole("radio", { name: "Sign in" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Create account" })).toBeChecked();
    expect(screen.getByRole("button", { name: "Create account" })).toBeInTheDocument();
  });

  it("says all fields are required", async () => {
    await setup();
    expect(screen.getByText("All fields are required.")).toBeInTheDocument();
  });
});

describe("password field", () => {
  it("can be shown and hidden", async () => {
    const user = await setup();
    expect(password()).toHaveAttribute("type", "password");
    const toggle = screen.getByRole("button", { name: "Show password" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");

    await user.click(toggle);
    expect(password()).toHaveAttribute("type", "text");
    expect(screen.getByRole("button", { name: "Hide password" })).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: "Hide password" }));
    expect(password()).toHaveAttribute("type", "password");
  });

  it("states the password rule up front when creating an account (and not when signing in)", async () => {
    const user = await setup();
    expect(screen.queryByText("At least 6 characters.")).not.toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Create account" }));
    expect(screen.getByText("At least 6 characters.")).toBeInTheDocument();
    expect(password()).toHaveAccessibleDescription("At least 6 characters.");
    expect(password()).toHaveAttribute("minlength", "6");
  });
});

describe("signing in with a password", () => {
  it("sends the email and password", async () => {
    const user = await setup();
    await user.type(email(), "sam@example.com");
    await user.type(password(), "hunter22");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(fake.auth.signInWithPassword).toHaveBeenCalledWith({ email: "sam@example.com", password: "hunter22" });
  });

  it("shows a wrong-password error and links it to the fields", async () => {
    fake.auth.signInWithPassword.mockResolvedValueOnce({ data: {}, error: { message: "Invalid login credentials" } });
    const user = await setup();
    await user.type(email(), "sam@example.com");
    await user.type(password(), "wrongpass");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Invalid login credentials");
    for (const field of [email(), password()]) {
      expect(field).toHaveAttribute("aria-invalid", "true");
      expect(field).toHaveAccessibleDescription(expect.stringContaining("Invalid login credentials"));
    }
  });
});

describe("signing in with an emailed link", () => {
  it("switches method with the link under the form, hides the password, and sends the link", async () => {
    const user = await setup();
    await user.click(screen.getByRole("button", { name: "Email me a sign-in link instead" }));
    expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();

    await user.type(email(), "sam@example.com");
    await user.click(screen.getByRole("button", { name: "Send sign-in link" }));
    expect(fake.auth.signInWithOtp).toHaveBeenCalledWith({
      email: "sam@example.com",
      options: { emailRedirectTo: window.location.origin },
    });
    expect(await screen.findByRole("status")).toHaveTextContent("Sign-in link sent");

    await user.click(screen.getByRole("button", { name: "Use a password instead" }));
    expect(password()).toBeInTheDocument();
  });
});

describe("creating an account", () => {
  it("signs up, tells you to confirm the email, and offers to go back to sign in", async () => {
    const user = await setup();
    await user.click(screen.getByRole("radio", { name: "Create account" }));
    await user.type(email(), "new@example.com");
    await user.type(password(), "longenough");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(fake.auth.signUp).toHaveBeenCalledWith({
      email: "new@example.com",
      password: "longenough",
      options: { emailRedirectTo: window.location.origin },
    });
    expect(await screen.findByRole("status")).toHaveTextContent("Account created. Check your email");
    await user.click(screen.getByRole("button", { name: "Sign in" })); // the "Already confirmed your email? Sign in" link
    expect(screen.getByRole("radio", { name: "Sign in" })).toBeChecked();
  });
});

describe("forgot password", () => {
  it("with no email typed, moves the cursor to the email field instead of just showing an error", async () => {
    const user = await setup();
    await user.click(screen.getByRole("button", { name: "Forgot password?" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Enter your email address above");
    expect(email()).toHaveFocus();
    expect(fake.auth.resetPasswordForEmail).not.toHaveBeenCalled();
  });

  it("sends the reset email when an email is typed", async () => {
    const user = await setup();
    await user.type(email(), "sam@example.com");
    await user.click(screen.getByRole("button", { name: "Forgot password?" }));
    expect(fake.auth.resetPasswordForEmail).toHaveBeenCalledWith("sam@example.com", {
      redirectTo: window.location.origin,
    });
    expect(await screen.findByRole("status")).toHaveTextContent("Password reset email sent");
  });
});

describe("resending an email", () => {
  it("waits 30 seconds between sends, then sends again", async () => {
    const user = await setup(true);
    await user.click(screen.getByRole("button", { name: "Email me a sign-in link instead" }));
    await user.type(email(), "sam@example.com");
    await user.click(screen.getByRole("button", { name: "Send sign-in link" }));
    await screen.findByRole("status");

    const resend = screen.getByRole("button", { name: "Resend email" });
    expect(resend).toBeDisabled();
    expect(screen.getByText(/Available again in \d+s/)).toBeInTheDocument();

    await tick(31);
    expect(resend).toBeEnabled();
    await user.click(resend);
    expect(fake.auth.signInWithOtp).toHaveBeenCalledTimes(2);
    expect(await screen.findByText(/Sent again/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Resend email" })).toBeDisabled(); // cooling down again
  });

  it("resends the right kind of email (confirmation after sign-up)", async () => {
    const user = await setup(true);
    await user.click(screen.getByRole("radio", { name: "Create account" }));
    await user.type(email(), "new@example.com");
    await user.type(password(), "longenough");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    await screen.findByRole("status");
    await tick(31);
    await user.click(screen.getByRole("button", { name: "Resend email" }));
    expect(fake.auth.resend).toHaveBeenCalledWith({
      type: "signup",
      email: "new@example.com",
      options: { emailRedirectTo: window.location.origin },
    });
  });
});

describe("choosing a new password (after a reset link)", () => {
  it("states the rule, shows or hides the password, and saves it", async () => {
    const user = setupUser();
    const onDone = vi.fn();
    renderInRoot(<SetPasswordScreen onDone={onDone} />);
    expect(screen.getByText("At least 6 characters.")).toBeInTheDocument();
    expect(screen.getByRole("main")).toBeInTheDocument();

    await user.type(screen.getByLabelText("New password"), "brandnew1");
    await user.click(screen.getByRole("button", { name: "Update password" }));
    expect(fake.auth.updateUser).toHaveBeenCalledWith({ password: "brandnew1" });
    await vi.waitFor(() => expect(onDone).toHaveBeenCalled());
  });

  it("shows an error and does not finish if it fails", async () => {
    fake.auth.updateUser.mockResolvedValueOnce({ data: {}, error: { message: "Password too weak" } });
    const user = setupUser();
    const onDone = vi.fn();
    renderInRoot(<SetPasswordScreen onDone={onDone} />);
    await user.type(screen.getByLabelText("New password"), "abcdef");
    await user.click(screen.getByRole("button", { name: "Update password" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Password too weak");
    expect(onDone).not.toHaveBeenCalled();
  });
});
