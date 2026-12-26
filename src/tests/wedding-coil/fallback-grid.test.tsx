import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { FallbackGrid } from "../../animations/wedding-coil/fallback-grid";
import type { ReelProject } from "../../animations/wedding-coil/engine";

const projects: ReelProject[] = [
  {
    name: "Villa al tramonto",
    category: "Destination wedding",
    description: "La villa si accende al calar del buio.",
    image: "/assets/wedding-coil/villa-tramonto.avif",
    link: "#galleria",
  },
  {
    name: "Ponte di Rialto",
    category: "Venezia",
    description: "Il bacio sotto la pietra del Rialto.",
    image: "/assets/wedding-coil/ponte-rialto.avif",
    link: "#galleria",
  },
];

describe("wedding coil fallback grid", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders an accessible static grid with the local assets", () => {
    render(<FallbackGrid projects={projects} />);
    expect(
      screen.getByRole("img", {
        name: /Villa al tramonto — Destination wedding/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: /Ponte di Rialto — Venezia/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(2);
    expect(
      screen.getByRole("link", { name: /Vai a Villa al tramonto/i }),
    ).toHaveAttribute("href", "#galleria");
  });
});
