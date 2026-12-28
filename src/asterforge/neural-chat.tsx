import { copyText } from "#/asterforge/messages";
import { randomUUID } from "#/utils/random-uuid";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Plus,
  Trash2,
  Settings2,
  MessageSquare,
  Copy,
  Square,
} from "#/asterforge/icons";
import { MarkdownRenderer } from "#/components/features/markdown/markdown-renderer";
import { usePersistentState } from "./use-persistent-state";
import { type Conversation } from "./workspace-data";
import { useOllama } from "./use-ollama";
import { generateChat, type ChatTurn, type GenerationOptions } from "./ollama";
import { ModuleArt } from "./artwork";
import { AsterForgeSymbol } from "./components";
import { AFActionButton, AFStatus, AFEmpty } from "./workspace-widgets";
import { createLocalChatReply } from "./neural-chat-local";

const generationFields = ["temperature", "top_p", "top_k", "num_ctx"] as const;

export function NeuralChatView() {
  const [conversations, setConversations] = usePersistentState(
    "asterforge:conversations",
    [] as Conversation[],
  );
  const [activeId, setActiveId] = useState("");
  const [composer, setComposer] = useState("");
  const [search, setSearch] = useState("");
  const [model, setModel] = usePersistentState("asterforge:config:model", "");
  const [options, setOptions] = useState<GenerationOptions>({
    temperature: 0.7,
    top_p: 0.9,
  });
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [partial, setPartial] = useState("");
  const request = useRef<AbortController | null>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const { data, status, error, refresh } = useOllama();
  const active =
    conversations.find((c) => c.id === activeId) ?? conversations[0];
  const models = data?.models ?? [];
  const validModel = models.some((m) => m.name === model);
  useEffect(() => {
    if (!model && data?.defaultModel) setModel(data.defaultModel);
  }, [data, model]);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    const el = messagesRef.current;
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 220)
      el.scrollTop = el.scrollHeight;
  }, [partial, active?.messages]);
  function create() {
    const next: Conversation = {
      id: randomUUID(),
      title: "New conversation",
      demo: false,
      messages: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setConversations((p) => [next, ...p]);
    setActiveId(next.id);
    setComposer("");
    setNotice("");
  }
  async function send(e: FormEvent) {
    e.preventDefault();
    const text = composer.trim();
    if (!active || active.demo || !text || request.current) return;
    const useOllamaModel = status === "Connected" && validModel;
    const id = active.id,
      turnId = randomUUID(),
      controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setPartial("");
    setNotice("");
    const history: ChatTurn[] = active.messages
      .filter((m) => m.role !== "draft")
      .map((m) => ({ role: m.role as "user" | "assistant", content: m.text }));
    // Do not add a failed/cancelled turn to the completed history.
    try {
      const turns = [...history, { role: "user" as const, content: text }];
      let answer: string;
      if (useOllamaModel) {
        answer = await generateChat(
          model,
          turns,
          options,
          controller.signal,
          (delta) => setPartial((p) => p + delta),
        );
      } else {
        answer = createLocalChatReply(text, turns.slice(0, -1));
        for (let offset = 0; offset < answer.length; offset += 12) {
          if (controller.signal.aborted) {
            throw new DOMException("Generation cancelled.", "AbortError");
          }
          setPartial((current) => current + answer.slice(offset, offset + 12));
          await new Promise((resolve) => setTimeout(resolve, 16));
        }
      }
      setConversations((previous) =>
        previous.map((c) =>
          c.id === id
            ? {
                ...c,
                model: useOllamaModel ? model : undefined,
                updatedAt: new Date().toISOString(),
                title: c.messages.length ? c.title : text.slice(0, 55),
                messages: [
                  ...c.messages,
                  {
                    id: turnId,
                    role: "user",
                    text,
                    time: new Date().toISOString(),
                  },
                  {
                    id: randomUUID(),
                    role: "assistant",
                    text: answer,
                    time: new Date().toISOString(),
                  },
                ],
              }
            : c,
        ),
      );
      setComposer("");
      setNotice(
        useOllamaModel
          ? copyText.generationComplete
          : copyText.localResponseComplete,
      );
    } catch (e) {
      setNotice(
        controller.signal.aborted
          ? "Generation cancelled. Your message is ready to retry."
          : e instanceof Error
            ? e.message
            : "Generation failed.",
      );
    } finally {
      request.current = null;
      setBusy(false);
      setPartial("");
    }
  }
  return (
    <div className="af-ws-chat-page">
      <aside className="af-ws-chat-sidebar">
        <div className="af-ws-chat-sidebar-head">
          <b>{copyText.conversations}</b>
          <AFActionButton disabled={busy} onClick={create}>
            <Plus size={16} /> {copyText.new}
          </AFActionButton>
        </div>
        <input
          aria-label={copyText.searchConversations}
          placeholder={copyText.findConversation}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="af-ws-conversation-list">
          {conversations
            .filter((c) => c.title.toLowerCase().includes(search.toLowerCase()))
            .map((c) => (
              <button
                key={c.id}
                disabled={busy}
                onClick={() => {
                  setActiveId(c.id);
                  setNotice("");
                }}
                className={c.id === active?.id ? "is-active" : ""}
              >
                <MessageSquare size={15} />
                <span>
                  <b>{c.title}</b>
                  <small>
                    {c.demo
                      ? copyText.exampleTranscript
                      : copyText.savedHistory}
                  </small>
                </span>
              </button>
            ))}
        </div>
        <div className="af-ws-chat-sidebar-foot">
          <AFStatus
            tone={status === "Connected" && validModel ? "success" : "info"}
          >
            {status === "Connected" && validModel
              ? copyText.ollamaConnected
              : copyText.localResponsesReady}
          </AFStatus>
          <small>{copyText.storageStatusIsShownInTheWorkspaceFooter}</small>
        </div>
      </aside>
      <section className="af-ws-chat-main">
        <header>
          <ModuleArt
            variant="illustration"
            className="af-chat-title-art"
            module="neural-chat"
          />
          <div className="af-chat-title-copy">
            <p className="af-eyebrow">{copyText.neuralChat}</p>
            <h2>{active?.title ?? copyText.newConversation}</h2>
          </div>
          {active && (
            <div className="af-ws-actions">
              <AFActionButton
                disabled={busy}
                label={copyText.renameConversation}
                onClick={() => {
                  const title = window.prompt(
                    "Conversation title",
                    active.title,
                  );
                  if (title?.trim())
                    setConversations((p) =>
                      p.map((c) =>
                        c.id === active.id
                          ? {
                              ...c,
                              title: title.trim().slice(0, 120),
                              updatedAt: new Date().toISOString(),
                            }
                          : c,
                      ),
                    );
                }}
              >
                <Settings2 size={15} />
              </AFActionButton>
              <AFActionButton
                disabled={busy}
                label={copyText.deleteConversation}
                onClick={() => {
                  if (window.confirm("Delete conversation and its messages?"))
                    setConversations((p) =>
                      p.filter((c) => c.id !== active.id),
                    );
                }}
              >
                <Trash2 size={15} />
              </AFActionButton>
            </div>
          )}
        </header>
        <div className="af-ws-chat-messages" ref={messagesRef}>
          {active?.messages.map((m) => (
            <article
              key={m.id}
              className={"af-ws-message af-ws-message--" + m.role}
            >
              <span className="af-ws-message-avatar">
                {m.role === "user" ? "YOU" : <AsterForgeSymbol size={19} />}
              </span>
              <div>
                <b>
                  {m.role === "assistant"
                    ? active.demo
                      ? copyText.exampleAssistant
                      : copyText.assistant
                    : m.role === "draft"
                      ? copyText.unsentDraft
                      : copyText.you}
                </b>
                <MarkdownRenderer
                  content={m.text}
                  allowHtml={false}
                  includeStandard
                  includeHeadings
                />
                <AFActionButton
                  onClick={() =>
                    void navigator.clipboard
                      .writeText(m.text)
                      .catch(() => setNotice("Clipboard unavailable."))
                  }
                >
                  <Copy size={12} /> {copyText.copy}
                </AFActionButton>
              </div>
            </article>
          ))}
          {busy && (
            <>
              <article className="af-ws-message">
                <div>
                  <b>{copyText.you}</b>
                  <p>{composer}</p>
                </div>
              </article>
              <article className="af-ws-message">
                <div>
                  <b>{copyText.generating}</b>
                  <MarkdownRenderer content={partial} allowHtml={false} />
                </div>
              </article>
            </>
          )}
          {!active?.messages.length && !busy && (
            <AFEmpty
              icon={<ModuleArt variant="card" module="neural-chat" />}
              title={copyText.startAConversation}
              description={copyText.neuralChatEmptyDescription}
              action={
                <AFActionButton variant="primary" onClick={create}>
                  <Plus size={14} /> {copyText.new}
                </AFActionButton>
              }
            />
          )}
        </div>
        <div className="af-ws-chat-compose">
          <div className="af-ws-compose-meta">
            <label>
              {copyText.model}{" "}
              <select
                value={model}
                disabled={busy}
                onChange={(e) => setModel(e.target.value)}
              >
                <option value="">{copyText.localResponsesReady}</option>
                {model && !validModel && (
                  <option value={model}>
                    {model} {copyText.unavailable}
                  </option>
                )}
                {models.map((m) => (
                  <option key={m.name}>{m.name}</option>
                ))}
              </select>
            </label>
            <AFActionButton disabled={busy} onClick={() => void refresh()}>
              {copyText.refresh}
            </AFActionButton>
            <AFStatus
              tone={status === "Connected" && validModel ? "success" : "info"}
            >
              {status === "Connected" && validModel
                ? copyText.ollamaConnected
                : copyText.localResponsesReady}
            </AFStatus>
          </div>
          <details>
            <summary>{copyText.generationOptions}</summary>
            <div className="af-ws-actions">
              {generationFields.map((k) => (
                <label key={k}>
                  {k}
                  <input
                    type="number"
                    disabled={busy}
                    value={options[k] ?? ""}
                    step={k === "temperature" || k === "top_p" ? 0.1 : 1}
                    onChange={(e) =>
                      setOptions((p) => ({
                        ...p,
                        [k]:
                          e.target.value === ""
                            ? undefined
                            : Number(e.target.value),
                      }))
                    }
                  />
                </label>
              ))}
            </div>
          </details>
          <form onSubmit={send}>
            <textarea
              rows={3}
              value={composer}
              disabled={busy}
              onChange={(e) => setComposer(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder={
                active?.demo
                  ? copyText.createANewConversationFirst
                  : copyText.writeAMessage
              }
            />
            <div>
              <AFActionButton disabled={busy} onClick={() => setComposer("")}>
                {copyText.clear}
              </AFActionButton>
              {busy ? (
                <AFActionButton onClick={() => request.current?.abort()}>
                  <Square size={14} /> {copyText.cancel}
                </AFActionButton>
              ) : (
                <AFActionButton
                  type="submit"
                  variant="primary"
                  disabled={!active || active.demo || !composer.trim()}
                >
                  {copyText.send} <ArrowRight size={14} />
                </AFActionButton>
              )}
            </div>
          </form>
          <p role="status">
            {notice ||
              error ||
              (active?.demo
                ? copyText.exampleTranscriptsCannotBeSent
                : copyText.shiftEnterForANewLine)}
          </p>
        </div>
      </section>
    </div>
  );
}
