import { invoke } from "@tauri-apps/api/core";
import { Button, Heading, OledBase, Stack, Text } from "@mp/dying";
import { useState } from "react";

export default function App() {
  const [status, setStatus] = useState("Ready");

  const checkRust = async () => {
    const res = await invoke<string>("ping");
    setStatus(res);
  };

  return (
    <OledBase>
      <Stack gap="4" className="p-8">
        <Heading level={1} size="h1">GaneGan Desktop</Heading>
        <Text variant="secondary">{status}</Text>
        <Button onClick={checkRust}>Test Rust IPC</Button>
      </Stack>
    </OledBase>
  );
}