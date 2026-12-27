export async function consumeChatStream(
  body: ReadableStream<Uint8Array>,
  onText: (delta: string) => void,
): Promise<string> {
  const reader = body.getReader(),
    decoder = new TextDecoder();
  let buffer = "",
    answer = "",
    done = false;
  function line(text: string) {
    if (!text.trim()) return;
    const value = JSON.parse(text);
    if (value.error) throw new Error(String(value.error));
    if (done) throw new Error("Unexpected content after completion.");
    const delta = value.message?.content;
    if (typeof delta === "string") {
      answer += delta;
      onText(delta);
    }
    if (value.done === true) done = true;
  }
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      buffer += decoder.decode(chunk.value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const item of lines) line(item);
    }
    buffer += decoder.decode();
    line(buffer);
    if (!done)
      throw new Error("Ollama disconnected before completing the response.");
    return answer;
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
