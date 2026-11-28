import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { fakeApi, json } from "@/test/fake-api";
import { renderWithProviders } from "@/test/render";

import { ResumesPage } from "./resumes-page";

const replace = vi.fn();
let search = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
  usePathname: () => "/resumes",
  useSearchParams: () => new URLSearchParams(search),
}));

const RESUMES = [{ id: 1, name: "Fall 2026", text: "Python", is_active: true, created_at: "2026-09-01T12:00:00Z" }];

beforeEach(() => {
  replace.mockClear();
  fakeApi({ "GET /api/resumes/": json(RESUMES), "GET /api/applications/": json([]) });
});

describe("ResumesPage", () => {
  it("opens on the Match tab", async () => {
    search = "";
    renderWithProviders(<ResumesPage />);
    expect(screen.getByRole("tab", { name: "Match" })).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByText(/The score updates as you type/)).toBeInTheDocument();
  });

  it("opens the tab named in the URL", async () => {
    search = "tab=manage";
    renderWithProviders(<ResumesPage />);
    expect(screen.getByRole("tab", { name: "My resumes" })).toHaveAttribute("aria-selected", "true");
    expect(await screen.findByText("Fall 2026")).toBeInTheDocument();
  });

  it("puts the chosen tab in the URL", async () => {
    search = "";
    renderWithProviders(<ResumesPage />);
    await userEvent.click(screen.getByRole("tab", { name: "My resumes" }));
    expect(replace).toHaveBeenCalledWith("/resumes?tab=manage", { scroll: false });
  });
});
