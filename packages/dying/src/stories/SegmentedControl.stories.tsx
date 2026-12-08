import type { Meta, StoryObj } from "@storybook/react-vite";
import React, { useState } from "react";
import { SegmentedControl } from "../components/Tabs";

const meta: Meta<typeof SegmentedControl> = {
  title: "Components/SegmentedControl",
  component: SegmentedControl,
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof SegmentedControl>;

export const Interactive: Story = {
  render: () => {
    const [value, setValue] = useState<"songs" | "albums" | "artists">("songs");
    return (
      <SegmentedControl
        value={value}
        onValueChange={setValue}
        aria-label="Library filter"
        options={[
          { value: "songs", label: "Songs" },
          { value: "albums", label: "Albums" },
          { value: "artists", label: "Artists" },
        ]}
      />
    );
  },
};
