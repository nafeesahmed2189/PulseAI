import { generateVisionReply } from "./openRouterVision.js";

export const MODEL = "nvidia/nemotron-3.5-super-vl:free";

export function generateReply(messages) {
  return generateVisionReply(MODEL, messages);
}