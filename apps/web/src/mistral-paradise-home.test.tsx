import { describe, expect, test } from "bun:test";

import { render, screen } from "@testing-library/react";

import { MistralParadiseHome } from "./mistral-paradise-home";

describe("MistralParadiseHome", () => {
  test("affiche le nom de l’app et le logo Mistral fourni", () => {
    render(<MistralParadiseHome appName="Mistral Paradise" />);

    expect(screen.getByRole("heading", { level: 1, name: "Mistral Paradise" })).toBeTruthy();
    expect(screen.getByAltText("Logo Mistral").getAttribute("src")).toBe("/mistral-logo.png");
  });

  test("relie la navigation aux sections de la homepage", () => {
    render(<MistralParadiseHome appName="Mistral Paradise" />);

    expect(screen.getByRole("link", { name: "L’expérience" }).getAttribute("href")).toBe(
      "#experience",
    );
    expect(screen.getByRole("link", { name: "Les atouts" }).getAttribute("href")).toBe("#atouts");
    expect(screen.getByRole("link", { name: "Notre vision" }).getAttribute("href")).toBe("#vision");
  });
});
