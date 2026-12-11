import { config } from "../config.js";
import { KnowledgeChunk } from "../models/KnowledgeChunk.js";
import { AppError } from "../utils/errors.js";

async function embeddingFor(text) {
  const key = config.EMBEDDING_API_KEY;
  const provider = config.EMBEDDING_PROVIDER;
  const model = config.EMBEDDING_MODEL;
  if (!key || !provider || !model) throw new AppError("Embeddings are not configured", 503);
  const isOpenAI = provider === "openai";
  const endpoint = isOpenAI
    ? "https://api.openai.com/v1/embeddings"
    : `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:embedContent?key=${encodeURIComponent(key)}`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(isOpenAI ? { authorization: `Bearer ${key}` } : {}),
    },
    body: JSON.stringify(isOpenAI
      ? { model, input: text }
      : { model: `models/${model}`, content: { parts: [{ text }] } }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new AppError(`Embedding provider request failed (${response.status})`, 502);
  const result = await response.json();
  const vector = isOpenAI ? result.data?.[0]?.embedding : result.embedding?.values;
  if (!Array.isArray(vector) || vector.length === 0) throw new AppError("Embedding provider returned no vector", 502);
  if (vector.length !== config.VECTOR_DIMENSIONS) {
    throw new AppError(`Embedding dimension mismatch: expected ${config.VECTOR_DIMENSIONS}, received ${vector.length}`, 502);
  }
  return vector;
}

export async function addKnowledgeSource(source, text, tenantId) {
  const paragraphs = text.match(/[\s\S]{1,900}(?:\s|$)/g) || [];
  if (!paragraphs.length) throw new AppError("Knowledge source has no text");
  const documents = [];
  for (const paragraph of paragraphs) {
    const clean = paragraph.trim();
    if (clean) documents.push({ tenantId, source, text: clean, embedding: await embeddingFor(clean) });
  }
  await KnowledgeChunk.insertMany(documents);
  return documents.length;
}

export async function retrieveKnowledge(question, tenantId) {
  const embedding = await embeddingFor(question);
  return KnowledgeChunk.aggregate([
    { $vectorSearch: {
      index: config.MONGODB_VECTOR_INDEX,
      path: "embedding",
      queryVector: embedding,
      numCandidates: 50,
      limit: 5,
      filter: { tenantId },
    } },
    { $project: { _id: 0, text: 1, source: 1, score: { $meta: "vectorSearchScore" } } },
  ]);
}
