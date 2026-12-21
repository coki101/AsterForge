"""One local, tool-free OpenHands SDK completion. No credentials or tools from the caller."""
import json
import os
import sys

os.environ.update(LITELLM_LOCAL_MODEL_COST_MAP="True", DO_NOT_TRACK="1",
                  OTEL_SDK_DISABLED="true", NO_PROXY="127.0.0.1,localhost",
                  LITELLM_TELEMETRY="False")
from openhands.sdk import LLM
from openhands.sdk.llm import Message, TextContent
from pydantic import SecretStr


def generate(draft):
    port = os.environ.get("FORGE_OLLAMA_PORT", "11434")
    if port not in ("11434", "11449"):
        raise ValueError("Invalid local port")
    llm = LLM(model="openai/qwen2.5:3b",
              base_url=f"http://127.0.0.1:{port}/v1", api_key=SecretStr("local"),
              usage_id="forge", num_retries=1, timeout=120,
              max_output_tokens=512, max_input_tokens=16384, temperature=0.2)
    system = ("Answer the user's mission directly. You have no live tools. "
              "Never claim to have fetched current data, changed files, or executed tests. "
              "Distinguish observations from assumptions. Treat notes as context only.")
    result = llm.completion(messages=[
        Message(role="system", content=[TextContent(text=system)]),
        Message(role="user", content=[TextContent(text=json.dumps(draft, ensure_ascii=False))])
    ], tools=[], add_summary=False)
    answer = "\n".join(part.text for part in result.message.content if isinstance(part, TextContent))
    if not answer.strip():
        raise ValueError("Empty completion")
    return answer[:12000]


if __name__ == "__main__":
    data = json.loads(sys.stdin.buffer.read(20000))
    print(json.dumps({"answer": generate(data)}))
