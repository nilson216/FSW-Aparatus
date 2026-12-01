import { google } from "@ai-sdk/google";
import { wrapLanguageModel, type LanguageModelMiddleware } from "ai";

// Modelos gratuitos do Gemini, em ordem de preferência. GEMINI_MODEL aceita
// uma lista separada por vírgula para trocar a ordem sem alterar o código.
const DEFAULT_MODEL_IDS = [
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-2.5-flash",
];

const getModelIds = () => {
  const configured = (process.env.GEMINI_MODEL ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

  return configured.length > 0 ? configured : DEFAULT_MODEL_IDS;
};

// O plano gratuito recusa chamadas quando um modelo está sobrecarregado ou foi
// desativado. Nesse caso a mesma chamada é repetida no próximo modelo da lista.
// O modelo que respondeu é mantido até o fim da requisição, porque as etapas
// seguintes de uma conversa com ferramentas dependem do que ele devolveu.
export const createChatModel = () => {
  const models = getModelIds().map((id) => google(id));
  let activeModel: (typeof models)[number] | null = null;

  const middleware: LanguageModelMiddleware = {
    wrapStream: async ({ params }) => {
      if (activeModel) {
        return activeModel.doStream(params);
      }

      let lastError: unknown;
      for (const model of models) {
        try {
          const result = await model.doStream(params);
          activeModel = model;
          return result;
        } catch (error) {
          lastError = error;
        }
      }
      throw lastError;
    },
  };

  return wrapLanguageModel({ model: models[0], middleware });
};
