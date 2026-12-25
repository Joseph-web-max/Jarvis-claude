import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as null | { access_token: string } }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ auth: {
  onAuthStateChange: (cb: (e: string, s: unknown) => void) => cb("x", session.value) } }) }));

const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => ({ ok: true, status: 200, json: async () =>
  url === "/api/actions" ? [{ id: 7, kind: "send_email", status: "pending", payload: { to: "a@b.com" } }] : [] }));

async function start(token: string | null) {
  session.value = token ? { access_token: token } : null;
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("speechSynthesis", { cancel() {}, speak() {} });
  HTMLMediaElement.prototype.pause = () => {};
  document.body.innerHTML = '<div id="root"></div>';
  vi.resetModules();
  await import("./App");
}
afterEach(() => { cleanup(); vi.clearAllMocks(); });

test("signed out users get a sign-in form", async () => {
  await start(null);
  fireEvent.click(await screen.findByRole("button", { name: "Settings" }));
  expect(await screen.findByPlaceholderText("Password")).toBeTruthy();
});

test("approving sends the decision to the server", async () => {
  await start("owner");
  fireEvent.click(await screen.findByRole("button", { name: "Approvals" }));
  expect(await screen.findByText("to: a@b.com")).toBeTruthy();
  expect(fetchMock.mock.calls.some(c => c[0].includes("approve"))).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Approve" }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/actions/7/approve", expect.objectContaining({ method: "POST" })));
});
