import { describe, expect, it, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { FallbackGrid } from "../../animations/portfolio-coil/fallback-grid";
import type { ReelProject } from "../../animations/portfolio-coil/engine";

const projects: ReelProject[] = [
  {
    name: "FORME",
    category: "Architecture",
    description: "Concrete volumes shaped by Mediterranean light.",
    image: "https://example.com/forme-cover.webp",
    link: "#forme",
  },
  {
    name: "MAISON",
    category: "Interiors",
    description: "Restored 1930s apartments.",
    image: "https://example.com/maison-cover.webp",
    link: "#maison",
  },
];

describe("FallbackGrid island", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders an accessible static project grid", () => {
    render(<FallbackGrid projects={projects} />);
    expect(
      screen.getByRole("img", { name: /FORME — Architecture/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: /MAISON — Interiors/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Concrete volumes shaped by Mediterranean light."),
    ).toBeInTheDocument();
  });

  it("keeps the grid free of case-study buttons and exposes the destination links", () => {
    render(<FallbackGrid projects={projects} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(projects.length);
    expect(screen.getByRole("link", { name: /View FORME/i })).toHaveAttribute(
      "href",
      "#forme",
    );
  });

  it("shows each project image in the static grid", () => {
    render(<FallbackGrid projects={projects} />);
    const img = screen.getByRole("img", {
      name: /FORME — Architecture/,
    }) as HTMLImageElement;
    expect(img.src).toBe("https://example.com/forme-cover.webp");
  });
});
