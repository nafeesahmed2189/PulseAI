import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.OPENROUTER_API_KEY || process.env.OPEN_ROUTER_KEY,
  baseURL: "https://openrouter.ai/api/v1",
  timeout: 120_000,
});

export async function generateVisionReply(model, messages) {
  const response = await client.chat.completions.create({
    model,
    messages: messages.map(
      ({ role, content, reasoningDetails, reasoning_details }) => ({
        role,
        content,
        ...((reasoningDetails ?? reasoning_details) != null
          ? { reasoning_details: reasoningDetails ?? reasoning_details }
          : {}),
      }),
    ),
    reasoning: { enabled: true },
  });

  const assistantMessage = response.choices[0]?.message;
  if (typeof assistantMessage?.content !== "string" || !assistantMessage.content.trim()) {
    throw new Error("The vision model returned no assistant message content");
  }

  return {
    text: assistantMessage.content,
    reasoningDetails: assistantMessage.reasoning_details ?? null,
  };
}
