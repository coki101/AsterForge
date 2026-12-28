export type LocalChatTurn = {
  role: "user" | "assistant" | "system";
  content: string;
};

function isSpanish(text: string) {
  return (
    /[¿¡áéíóúñü]/i.test(text) ||
    /\b(hola|buenas|gracias|quiero|necesito|puedes|ayuda|proyecto|como|qué|por qué|también|entonces|vale)\b/i.test(
      text,
    )
  );
}

function excerpt(value: string, limit = 110) {
  const clean = value.replace(/\s+/g, " ").trim();
  return clean.length > limit ? clean.slice(0, limit - 1) + "…" : clean;
}

/** Lightweight local conversation fallback for when Ollama is unavailable. */
export function createLocalChatReply(
  prompt: string,
  history: LocalChatTurn[] = [],
): string {
  const input = prompt.trim();
  const normalized = input.toLocaleLowerCase();
  const withoutOpeningPunctuation = normalized.replace(/^[¿¡\s]+/, "");
  const spanish = isSpanish(input);
  const previousUser = [...history]
    .reverse()
    .find((turn) => turn.role === "user" && turn.content.trim());

  if (!input) {
    return spanish
      ? "Escribe un mensaje y seguimos desde ahí."
      : "Send a message and we can continue from there.";
  }
  if (
    /^(hola|buenas|buenos días|buenas tardes|buenas noches|hello|hi|hey)[!.\s]*$/i.test(
      input,
    )
  ) {
    return spanish
      ? "¡Hola! ¿En qué te gustaría trabajar hoy? Podemos resolver una duda, ordenar una idea o preparar los siguientes pasos de un proyecto."
      : "Hello! What would you like to work on today? We can explore a question, organise an idea or plan the next steps of a project.";
  }
  if (/\b(gracias|muchas gracias|thanks|thank you|thx)\b/i.test(normalized)) {
    return spanish
      ? "¡De nada! Podemos seguir con el tema anterior o empezar algo nuevo. ¿Qué te resulta más útil ahora?"
      : "You're welcome. We can continue with the previous topic or start something new. What would be most useful now?";
  }
  if (
    /\b(quién eres|quien eres|qué puedes hacer|que puedes hacer|what can you do|who are you)\b/i.test(
      normalized,
    )
  ) {
    return spanish
      ? "Soy el asistente conversacional de AsterForge. Puedo ayudarte a estructurar ideas, preparar planes, revisar código y aclarar decisiones. ¿Qué quieres resolver primero?"
      : "I'm the AsterForge conversation assistant. I can help structure ideas, plan work, review code and clarify decisions. What would you like to tackle first?";
  }
  if (
    /^(y |y si|también|además|entonces|vale,|de acuerdo|and |also |what about|then |okay,)/i.test(
      withoutOpeningPunctuation,
    ) &&
    previousUser
  ) {
    const topic = excerpt(previousUser.content, 90);
    return spanish
      ? `Siguiendo con «${topic}», el siguiente paso es concretar una decisión pequeña y comprobable. Podemos comparar opciones, definir prioridades o convertirlo en tareas. ¿Qué parte quieres desarrollar ahora?`
      : `Building on “${topic}”, the next step is to make one small, testable decision. We can compare options, set priorities or turn the idea into tasks. Which part should we develop next?`;
  }
  if (
    /\b(código|codigo|programar|programación|programacion|react|typescript|javascript|bug|error|code|coding|debug)\b/i.test(
      normalized,
    )
  ) {
    return spanish
      ? "Perfecto. Para revisar el desarrollo sin asumir detalles, empezaría por reproducir el comportamiento, localizar el componente responsable y comprobar el cambio con una prueba. Comparte el archivo o el error concreto y lo trabajamos."
      : "Great. To review the implementation without guessing, I'd first reproduce the behaviour, locate the responsible component and verify the change with a test. Share the file or exact error and we can work through it.";
  }
  if (
    /\b(organizar|planificar|plan|roadmap|prioridades|objetivos|organise|organize|planning|priorities|milestones)\b/i.test(
      normalized,
    )
  ) {
    return spanish
      ? "Claro. Lo dividiría en tres partes: definir el resultado esperado, ordenar el trabajo por impacto y establecer hitos verificables. ¿Cuál es el objetivo principal y qué plazo tienes?"
      : "Absolutely. I'd split this into three parts: define the outcome, order the work by impact and set verifiable milestones. What is the main goal and what timeline are you working with?";
  }
  if (
    /[?¿]/.test(input) ||
    /\b(qué|que|cómo|como|cuándo|cuando|dónde|donde|por qué|why|how|what|when|where|which)\b/i.test(
      normalized,
    )
  ) {
    return spanish
      ? `Buena pregunta. Para responderte con precisión sobre «${excerpt(input)}», necesito un poco de contexto: qué estás intentando conseguir y qué limitación te preocupa más. ¿Me das ese detalle?`
      : `Good question. To give you a useful answer about “${excerpt(input)}”, I need a little context: what outcome are you aiming for and which constraint matters most? Could you share that detail?`;
  }
  return spanish
    ? `Entiendo lo que planteas: «${excerpt(input)}». Podemos convertirlo en un siguiente paso concreto, separar lo importante de lo accesorio y revisar las opciones. ¿Qué resultado quieres conseguir?`
    : `I understand what you're describing: “${excerpt(input)}”. We can turn it into a concrete next step, separate essentials from nice-to-haves and review the options. What outcome are you aiming for?`;
}
