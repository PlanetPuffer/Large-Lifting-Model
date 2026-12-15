import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NEW_PROFILE } from "@/test/fixtures";
import { bodyOf, calls, json, mockFetch } from "@/test/http";
import { renderApp, signIn } from "@/test/render";

describe("onboarding", () => {
  it("walks through the three steps and saves the profile in one go", async () => {
    signIn();
    let sent: Record<string, unknown> = {};
    const fetch = mockFetch({
      "GET /api/me/": () => json(NEW_PROFILE),
      "PATCH /api/me/": (init) => {
        sent = bodyOf(init);
        return json({ ...NEW_PROFILE, ...sent, onboarded: true });
      },
    });
    const { user, router } = renderApp("/");

    await screen.findByRole("heading", { name: "About you" });
    expect(screen.getByLabelText(/First name/)).toHaveValue("Sam");
    await user.type(screen.getByLabelText(/Last name/), "Okafor");
    await user.type(screen.getByLabelText(/Height/), "181.5");
    await user.click(screen.getByRole("radio", { name: "Male" }));
    await user.click(screen.getByRole("button", { name: /Continue/ }));

    await screen.findByRole("heading", { name: "Your training" });
    await user.click(screen.getByRole("radio", { name: /Advanced/ }));
    await user.click(screen.getByRole("radio", { name: "HIIT" }));
    await user.click(screen.getByRole("button", { name: /Continue/ }));

    await screen.findByRole("heading", { name: "Goals and injuries" });
    await user.type(screen.getByLabelText(/Injuries/), "Bad left knee");
    await user.click(screen.getByRole("button", { name: /Start training/ }));

    expect(await screen.findByRole("heading", { name: "Ready, Sam?" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/");
    expect(calls(fetch).filter((c) => c === "PATCH /api/me/")).toHaveLength(1);
    expect(sent).toEqual({
      first_name: "Sam",
      last_name: "Okafor",
      date_of_birth: null,
      gender: "male",
      height_cm: 181.5,
      weight_kg: null,
      experience: "advanced",
      favourite_type: "hiit",
      goal: "",
      injuries: "Bad left knee",
      notes: "",
    });
  });

  it("won't pass the training step without experience and a favourite type", async () => {
    signIn();
    const fetch = mockFetch({ "GET /api/me/": () => json(NEW_PROFILE) });
    const { user } = renderApp("/onboarding");

    await screen.findByRole("heading", { name: "About you" });
    await user.click(screen.getByRole("button", { name: /Continue/ }));
    await screen.findByRole("heading", { name: "Your training" });
    await user.click(screen.getByRole("button", { name: /Continue/ }));

    expect(screen.getAllByRole("alert").map((alert) => alert.textContent)).toEqual([
      "Pick your experience level.",
      "Pick the kind of training you enjoy most.",
    ]);
    expect(screen.getByRole("radio", { name: /Beginner/ })).toHaveFocus();
    expect(screen.getByRole("heading", { name: "Your training" })).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: /Beginner/ }));
    expect(screen.queryByText("Pick your experience level.")).not.toBeInTheDocument();
    expect(calls(fetch)).toEqual(["GET /api/me/"]);
  });

  it("goes back to the step with a field the server rejected", async () => {
    signIn();
    mockFetch({
      "GET /api/me/": () => json({ ...NEW_PROFILE, experience: "beginner", favourite_type: "yoga" }),
      "PATCH /api/me/": () => json({ height_cm: ["Ensure this value is greater than or equal to 50."] }, 400),
    });
    const { user } = renderApp("/onboarding");

    await screen.findByRole("heading", { name: "About you" });
    await user.type(screen.getByLabelText(/Height/), "12");
    await user.click(screen.getByRole("button", { name: /Continue/ }));
    await user.click(screen.getByRole("button", { name: /Continue/ }));
    await user.click(await screen.findByRole("button", { name: /Start training/ }));

    expect(await screen.findByRole("heading", { name: "About you" })).toBeInTheDocument();
    expect(screen.getByText("Ensure this value is greater than or equal to 50.")).toBeInTheDocument();
    expect(screen.getByLabelText(/Height/)).toHaveAttribute("aria-invalid", "true");
  });

  it("lets the user sign out instead", async () => {
    signIn();
    mockFetch({
      "GET /api/me/": () => json(NEW_PROFILE),
      "POST /api/auth/logout/": () => new Response(null, { status: 204 }),
      "GET /api/config/": () => json({ demo_mode: true, google_client_id: null }),
    });
    const { user, router } = renderApp("/onboarding");

    await user.click(await screen.findByRole("button", { name: "Sign out" }));

    await screen.findByRole("button", { name: "Try the demo" });
    expect(router.state.location.pathname).toBe("/sign-in");
  });
});

