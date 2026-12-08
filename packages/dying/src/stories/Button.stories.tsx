import type { Meta, StoryObj } from "@storybook/react-vite";
import React from "react";
import { Play, Heart } from "lucide-react";
import { Button } from "../components/Button";

const meta: Meta<typeof Button> = {
  title: "Components/Button",
  component: Button,
  tags: ["autodocs"],
  argTypes: {
    variant: {
      control: "select",
      options: ["primary", "accent", "secondary", "glass", "ghost", "outline", "danger", "pill"],
    },
    size: {
      control: "select",
      options: ["xs", "sm", "md", "lg", "xl"],
    },
  },
};

export default meta;
type Story = StoryObj<typeof Button>;

export const Accent: Story = {
  args: {
    variant: "accent",
    children: "Play Album",
    leftIcon: <Play size={16} />,
  },
};

export const Glass: Story = {
  args: {
    variant: "glass",
    children: "Save to Library",
    leftIcon: <Heart size={16} />,
  },
};

export const Loading: Story = {
  args: {
    variant: "primary",
    isLoading: true,
    loadingText: "Syncing...",
    children: "Sync",
  },
};
