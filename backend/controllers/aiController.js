import { answerHotelQuestion } from "../services/aiService.js";
import { addKnowledgeSource, retrieveKnowledge } from "../services/knowledgeService.js";

export async function ask(req, res) {
  const sources = await retrieveKnowledge(req.body.question, req.user.tenantId);
  const context = sources.map((source) => source.text).join("\n\n").slice(0, 12000);
  const answer = await answerHotelQuestion(
    `Use only this hotel context where relevant. If it does not contain the answer, say that you are not sure.\n\nContext:\n${context}\n\nQuestion: ${req.body.question}`,
  );
  res.json({ answer, sources: sources.map(({ source, score }) => ({ source, score })) });
}

export async function addSource(req, res) {
  const chunks = await addKnowledgeSource(req.body.source, req.body.text, req.user.tenantId);
  res.status(201).json({ chunks });
}
