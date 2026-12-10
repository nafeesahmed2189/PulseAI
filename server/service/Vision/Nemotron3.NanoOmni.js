import { generateVisionReply } from "./openRouterVision.js";

export const MODEL = "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free";

export function generateReply(messages) {
  return generateVisionReply(MODEL, messages);
}