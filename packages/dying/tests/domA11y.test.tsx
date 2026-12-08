import "./setupDom";

import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { render, fireEvent, cleanup } from "@testing-library/react";
import {
  ThemeProvider,
  useTheme,
  Button,
  IconButton,
  Text,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
  SegmentedControl,
} from "../src/index";

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-reduce-transparency");
  document.documentElement.classList.remove("dark");
});

function ThemeProbe() {
  const { resolvedTheme, setTheme, reduceTransparency, setReduceTransparency } = useTheme();
  return (
    <div>
      <span data-testid="resolved-theme">{resolvedTheme}</span>
      <span data-testid="reduce-transparency">{String(reduceTransparency)}</span>
      <Button onClick={() => setTheme("light")}>Light</Button>
      <Button onClick={() => setTheme("oled")}>OLED</Button>
      <Button onClick={() => setReduceTransparency(true)}>Reduce</Button>
    </div>
  );
}

describe("Dying Design System — DOM & Accessibility Runtime Suite", () => {
  test("ThemeProvider updates data-theme, dark class, and data-reduce-transparency on root", () => {
    const { getByTestId, getByText } = render(
      <ThemeProvider defaultTheme="dark">
        <ThemeProbe />
      </ThemeProvider>
    );

    assert.equal(getByTestId("resolved-theme").textContent, "dark");
    assert.equal(document.documentElement.getAttribute("data-theme"), "dark");
    assert.ok(document.documentElement.classList.contains("dark"));

    fireEvent.click(getByText("Light"));
    assert.equal(getByTestId("resolved-theme").textContent, "light");
    assert.equal(document.documentElement.getAttribute("data-theme"), "light");
    assert.ok(!document.documentElement.classList.contains("dark"));

    fireEvent.click(getByText("OLED"));
    assert.equal(getByTestId("resolved-theme").textContent, "oled");
    assert.equal(document.documentElement.getAttribute("data-theme"), "oled");
    assert.ok(document.documentElement.classList.contains("dark"));

    fireEvent.click(getByText("Reduce"));
    assert.equal(getByTestId("reduce-transparency").textContent, "true");
    assert.equal(document.documentElement.getAttribute("data-reduce-transparency"), "true");
  });

  test("Button and IconButton support asChild polymorphism, data-slot, and disabled state", () => {
    let clicked = 0;
    const { getByRole, getByTestId } = render(
      <div>
        <Button asChild variant="accent" size="sm">
          <a href="/library">Library</a>
        </Button>
        <IconButton
          aria-label="Play track"
          icon={<span aria-hidden="true">▶</span>}
          disabled
          onClick={() => {
            clicked += 1;
          }}
        />
        <Text tabular data-testid="duration">
          03:45
        </Text>
      </div>
    );

    const link = getByRole("link", { name: "Library" });
    assert.equal(link.getAttribute("data-slot"), "button");
    assert.equal(link.getAttribute("data-variant"), "accent");
    assert.equal(link.getAttribute("href"), "/library");

    const iconBtn = getByRole("button", { name: "Play track" }) as HTMLButtonElement;
    assert.equal(iconBtn.disabled, true);
    fireEvent.click(iconBtn);
    assert.equal(clicked, 0);

    assert.ok(getByTestId("duration").className.includes("tabular-nums"));
  });

  test("SegmentedControl exposes tablist/tab ARIA roles and updates active selection", () => {
    function Controlled() {
      const [val, setVal] = React.useState<"all" | "songs">("all");
      return (
        <SegmentedControl
          value={val}
          onValueChange={setVal}
          aria-label="Filter library"
          options={[
            { value: "all", label: "All" },
            { value: "songs", label: "Songs" },
          ]}
        />
      );
    }

    const { getByRole } = render(<Controlled />);
    const tablist = getByRole("tablist", { name: "Filter library" });
    assert.ok(tablist);

    const allTab = getByRole("tab", { name: "All" });
    const songsTab = getByRole("tab", { name: "Songs" });
    assert.equal(allTab.getAttribute("aria-selected"), "true");
    assert.equal(songsTab.getAttribute("aria-selected"), "false");

    fireEvent.mouseDown(songsTab);
    fireEvent.click(songsTab);
    assert.equal(songsTab.getAttribute("aria-selected"), "true");
    assert.equal(allTab.getAttribute("aria-selected"), "false");
  });

  test("Dialog opens on trigger click, exposes role=dialog, and closes on Escape", async () => {
    const { getByRole, findByRole, queryByRole } = render(
      <Dialog>
        <DialogTrigger asChild>
          <Button>Open Settings</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogTitle>Audio Settings</DialogTitle>
          <DialogDescription>Configure playback quality.</DialogDescription>
        </DialogContent>
      </Dialog>
    );

    assert.equal(queryByRole("dialog"), null);
    fireEvent.click(getByRole("button", { name: "Open Settings" }));

    const dialog = await findByRole("dialog");
    assert.ok(dialog);
    assert.ok(dialog.textContent?.includes("Audio Settings"));

    fireEvent.keyDown(dialog, { key: "Escape", code: "Escape" });
    assert.equal(queryByRole("dialog"), null);
  });
});
